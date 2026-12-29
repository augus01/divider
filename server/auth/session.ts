import { createHash, randomBytes, randomUUID } from "node:crypto";
import { isIP } from "node:net";
import type { IncomingMessage } from "node:http";
import { HttpError } from "../http.ts";
import { authAdmin, backendAuth, consumeRateLimit, type Backend } from "./backend.ts";

const cookiePattern = /^(?:__Host-|__Secure-)?amplifygen3\.session_token=[^;,\s]+$/;

function sessionCookie(header?: string) {
  return header?.split(";").map((part) => part.trim()).find((part) => cookiePattern.test(part));
}

export function browserCookie(lines: string[], secure: boolean) {
  for (const line of lines) {
    const pair = sessionCookie(line.split(";", 1)[0]);
    if (!pair || (!secure && pair.startsWith("__"))) continue;
    return `${pair}; Path=/; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
  }
  return null;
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
  const cookie = sessionCookie(req.headers.cookie);
  if (!cookie) return null;
  const result = await backendAuth(config, "get-session", { headers: { cookie } });
  if (result.status === 401) return null;
  if (!result.ok) throw new HttpError(502, "No pudimos leer tu sesión.");
  const session = await result.json() as { user?: { id?: string } } | null;
  return session?.user?.id || null;
}

export async function getUserToken(config: Backend, req: IncomingMessage) {
  const cookie = sessionCookie(req.headers.cookie);
  if (!cookie) throw new HttpError(401, "Tu sesión venció.");
  const result = await backendAuth(config, "token", { headers: { cookie } });
  if (result.status === 401) throw new HttpError(401, "Tu sesión venció.");
  if (!result.ok) throw new HttpError(502, "No pudimos leer tu sesión.");
  const body = await result.json() as { token?: string };
  if (!body.token) throw new HttpError(401, "Tu sesión venció.");
  return body.token;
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
  const cookie = result.ok ? browserCookie(result.headers.getSetCookie(), config.url.startsWith("https:")) : null;
  if (!cookie) {
    await admin.deleteUser({ userId: data.user.id });
    throw new HttpError(result.status === 429 ? 429 : 502, "No pudimos iniciar tu sesión.");
  }
  return { uid: data.user.id, cookie };
}
