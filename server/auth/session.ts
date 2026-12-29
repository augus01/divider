import { createHash, randomBytes, randomUUID } from "node:crypto";
import { isIP } from "node:net";
import type { IncomingMessage } from "node:http";
import { HttpError } from "../http.ts";
import { authAdmin, backendAuth, consumeRateLimit, type Backend } from "./backend.ts";

const cookiePattern = /^(?:__Host-|__Secure-)?amplifygen3\.session_token=[^;,\s]+$/;
const tokenCacheLimit = 512;
const tokenMaxAgeMs = 30_000;
const tokenExpiryMarginMs = 5_000;
type TokenEntry = { pending?: Promise<string>; cached?: { token: string; until: number } };
const tokens = new Map<string, TokenEntry>();

function sessionCookie(header?: string) {
  return header?.split(";").map((part) => part.trim()).find((part) => cookiePattern.test(part));
}

function tokenKey(config: Backend, cookie: string) {
  return createHash("sha256").update(JSON.stringify([config.url, config.key, cookie])).digest("hex");
}

export function invalidateUserToken(config: Backend, req: IncomingMessage, token?: string) {
  const cookie = sessionCookie(req.headers.cookie);
  if (!cookie) return;
  const key = tokenKey(config, cookie);
  if (token === undefined || tokens.get(key)?.cached?.token === token) tokens.delete(key);
}

function cacheUntil(token: string) {
  const parts = token.split(".");
  if (parts.length !== 3) return 0;
  try {
    const { exp } = JSON.parse(Buffer.from(parts[1], "base64url").toString()) as { exp?: unknown };
    return typeof exp === "number" && Number.isSafeInteger(exp)
      ? Math.min(Date.now() + tokenMaxAgeMs, exp * 1000 - tokenExpiryMarginMs) : 0;
  } catch {
    return 0;
  }
}

export function browserCookie(lines: string[], secure: boolean) {
  for (const line of lines) {
    const pair = sessionCookie(line.split(";", 1)[0]);
    if (!pair || (!secure && pair.startsWith("__"))) continue;
    return `${pair}; Path=/; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
  }
  return null;
}

const trustedHops = 4;
const privateAddress = /^(?:10\.|127\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|::1$|f[cd]|fe80:)/i;

// Hosting agrega saltos al final de X-Forwarded-For y uno de ellos es la red de quien llama. Se cuenta
// cada dirección pública de los últimos saltos: un prefijo inventado por el cliente queda fuera y no
// hace falta saber en qué posición exacta deja Hosting la dirección real.
export function rateSubjects(req: Pick<IncomingMessage, "headers"> & { socket: { remoteAddress?: string } }) {
  const header = req.headers["x-forwarded-for"];
  const hops = process.env.AMPLIFY_DEPLOYMENT_ID && typeof header === "string"
    ? header.split(",").slice(-trustedHops).map((hop) => hop.trim()).filter((hop) => isIP(hop) && !privateAddress.test(hop))
    : [];
  const addresses = hops.length ? [...new Set(hops)] : [req.socket.remoteAddress ?? "unknown"];
  return addresses.map((address) => createHash("sha256").update(address).digest("hex"));
}

export async function getSession(config: Backend, req: IncomingMessage) {
  const cookie = sessionCookie(req.headers.cookie);
  if (!cookie) return null;
  const result = await backendAuth(config, "get-session", { headers: { cookie } });
  if (result.status === 401) {
    invalidateUserToken(config, req);
    return null;
  }
  if (!result.ok) throw new HttpError(502, "No pudimos leer tu sesión.");
  const session = await result.json() as { user?: { id?: string } } | null;
  const uid = session?.user?.id || null;
  if (!uid) invalidateUserToken(config, req);
  return uid;
}

async function fetchUserToken(config: Backend, cookie: string) {
  const result = await backendAuth(config, "token", { headers: { cookie } });
  if (result.status === 401) throw new HttpError(401, "Tu sesión venció.");
  if (!result.ok) throw new HttpError(502, "No pudimos leer tu sesión.");
  const body = await result.json() as { token?: string };
  if (!body.token) throw new HttpError(401, "Tu sesión venció.");
  return body.token;
}

export async function getUserToken(config: Backend, req: IncomingMessage, reuse = false) {
  const cookie = sessionCookie(req.headers.cookie);
  if (!cookie) throw new HttpError(401, "Tu sesión venció.");
  if (!reuse) {
    try {
      return await fetchUserToken(config, cookie);
    } catch (error) {
      if (error instanceof HttpError && error.status === 401) invalidateUserToken(config, req);
      throw error;
    }
  }

  const key = tokenKey(config, cookie);
  const existing = tokens.get(key);
  if (existing?.pending) return existing.pending;
  if (existing?.cached && existing.cached.until > Date.now()) return existing.cached.token;
  tokens.delete(key);
  if (tokens.size >= tokenCacheLimit) {
    const oldest = tokens.keys().next().value;
    if (oldest !== undefined) tokens.delete(oldest);
  }
  const entry: TokenEntry = {};
  entry.pending = fetchUserToken(config, cookie).then((token) => {
    const until = cacheUntil(token);
    if (until > Date.now()) entry.cached = { token, until };
    return token;
  }).finally(() => {
    delete entry.pending;
    if (!entry.cached && tokens.get(key) === entry) tokens.delete(key);
  });
  tokens.set(key, entry);
  return entry.pending;
}

export async function startGuest(config: Backend, req: IncomingMessage) {
  const existing = await getSession(config, req);
  if (existing) return { uid: existing, cookie: null };

  await consumeRateLimit(config, "create", rateSubjects(req));
  const email = `guest-${randomUUID()}@divider.invalid`;
  const password = randomBytes(32).toString("base64url");
  const admin = authAdmin(config);
  const { data, error } = await admin.createUser({ email, password, name: "Invitado" });
  if (error || !data?.user?.id) throw new HttpError(502, "No pudimos crear tu sesión.");
  const result = await backendAuth(config, "sign-in/email", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }),
  });
  const cookie = result.ok ? browserCookie(result.headers.getSetCookie(), config.url.startsWith("https:")) : null;
  if (!cookie) {
    await admin.deleteUser({ userId: data.user.id });
    throw new HttpError(result.status === 429 ? 429 : 502, "No pudimos iniciar tu sesión.");
  }
  return { uid: data.user.id, cookie };
}
