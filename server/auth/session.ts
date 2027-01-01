import { createHash, randomBytes, randomUUID } from "node:crypto";
import { isIP } from "node:net";
import type { IncomingMessage } from "node:http";
import { DEMO_HEADER } from "../../src/shared/demo.ts";
import { HttpError } from "../http.ts";
import { authAdmin, backendAuth, consumeRateLimit, userData, type Backend } from "./backend.ts";

const cookiePattern = /^(?:__Host-|__Secure-)?amplifygen3\.session_token=[^;,\s]+$/;
const DEMO_COOKIE = "divider_demo_session";
const tokenCacheLimit = 512;
const tokenMaxAgeMs = 30_000;
const tokenExpiryMarginMs = 5_000;
type TokenEntry = { pending?: Promise<string>; cached?: { token: string; until: number } };
const tokens = new Map<string, TokenEntry>();

export function isDemoRequest(req: Pick<IncomingMessage, "headers">) {
  return req.headers[DEMO_HEADER] === "1";
}

/** El perfil demo existe si la sesión demo ya tiene su grupo de prueba (creado solo por create_demo_profile). */
export async function hasDemoProfile(config: Backend, req: IncomingMessage, uid: string) {
  const token = await getUserToken(config, req, true);
  const route = `groups?select=id&created_by=eq.${encodeURIComponent(uid)}&is_demo=eq.true&limit=1`;
  const result = await userData(config, token, route, { method: "GET" });
  if (result.status === 401) throw new HttpError(401, "Tu sesión venció.");
  if (!result.ok) throw new HttpError(502, "No pudimos leer tu sesión.");
  const rows = await result.json() as unknown;
  return Array.isArray(rows) && rows.length > 0;
}

function sessionCookie(req: Pick<IncomingMessage, "headers">) {
  const header = req.headers.cookie;
  if (!header) return undefined;
  const parts = header.split(";").map((part) => part.trim());
  if (!isDemoRequest(req)) return parts.find((part) => cookiePattern.test(part));
  const raw = parts.find((part) => part.startsWith(`${DEMO_COOKIE}=`));
  if (!raw) return undefined;
  try {
    const pair = Buffer.from(raw.slice(DEMO_COOKIE.length + 1), "base64url").toString("utf8");
    return cookiePattern.test(pair) ? pair : undefined;
  } catch {
    return undefined;
  }
}

function tokenKey(config: Backend, cookie: string) {
  return createHash("sha256").update(JSON.stringify([config.url, config.key, cookie])).digest("hex");
}

export function invalidateUserToken(config: Backend, req: IncomingMessage, token?: string) {
  const cookie = sessionCookie(req);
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

function parseBrowserCookie(lines: string[], secure: boolean) {
  for (const line of lines) {
    const [pair, ...attributes] = line.split(";").map((part) => part.trim());
    if (!pair || (!secure && pair.startsWith("__"))) continue;
    if (!cookiePattern.test(pair)) continue;
    const maxAge = attributes
      .map((attribute) => /^max-age=(\d+)$/i.exec(attribute)?.[1])
      .find((value) => value !== undefined && Number(value) > 0);
    return { pair, maxAge };
  }
  return null;
}

export function browserCookie(lines: string[], secure: boolean) {
  const found = parseBrowserCookie(lines, secure);
  if (!found) return null;
  return `${found.pair}; Path=/${found.maxAge ? `; Max-Age=${found.maxAge}` : ""}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
}

export function demoBrowserCookie(lines: string[], secure: boolean) {
  const found = parseBrowserCookie(lines, secure);
  if (!found) return null;
  const value = Buffer.from(found.pair, "utf8").toString("base64url");
  return `${DEMO_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
}

export function rateSubject(req: Pick<IncomingMessage, "headers"> & { socket: { remoteAddress?: string } }) {
  const header = req.headers["x-forwarded-for"];
  const forwarded = process.env.AMPLIFY_DEPLOYMENT_ID && typeof header === "string"
    ? header.split(",").at(-4)?.trim()
    : null;
  const address = forwarded && isIP(forwarded) ? forwarded : req.socket.remoteAddress ?? "unknown";
  return createHash("sha256").update(address).digest("hex");
}

export async function getSession(config: Backend, req: IncomingMessage) {
  const cookie = sessionCookie(req);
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
  const cookie = sessionCookie(req);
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

  await consumeRateLimit(config, "create", rateSubject(req));
  const email = `guest-${randomUUID()}@divider.invalid`;
  const password = randomBytes(32).toString("base64url");
  const admin = authAdmin(config);
  const { data, error } = await admin.createUser({ email, password, name: "Invitado" });
  if (error || !data?.user?.id) throw new HttpError(502, "No pudimos crear tu sesión.");
  const result = await backendAuth(config, "sign-in/email", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }),
  });
  const secure = config.url.startsWith("https:");
  const cookie = result.ok
    ? (isDemoRequest(req) ? demoBrowserCookie : browserCookie)(result.headers.getSetCookie(), secure)
    : null;
  if (!cookie) {
    await admin.deleteUser({ userId: data.user.id });
    throw new HttpError(result.status === 429 ? 429 : 502, "No pudimos iniciar tu sesión.");
  }
  return { uid: data.user.id, cookie };
}
