import { createServerAdmin, defaultChainCredentialsProvider } from "@aws-amplifygen3/auth-js/server";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { HttpError } from "../http.ts";

export type Backend = { url: string; key: string };

export function backend(): Backend {
  const url = process.env.AMPLIFY_BACKEND_URL;
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!url || !key) throw new HttpError(503, "La app no está conectada a Amplify todavía.");
  return { url: new URL(url).origin, key };
}

export function authAdmin(config: Backend) {
  return createServerAdmin({ baseUrl: `${config.url}/auth` });
}

export async function consumeRateLimit(config: Backend, action: "create" | "join", subjects: string[]) {
  const admin = createClient(config.url, { awsCredentialsProvider: defaultChainCredentialsProvider("guest rate limit") });
  for (const subject of subjects) {
    const { data, error } = await admin.rpc("take_guest_rate_limit", { p_action: action, p_subject: subject });
    if (error) throw new HttpError(503, "No pudimos validar el límite de intentos.", { code: error.code, message: error.message, subjects: subjects.length });
    if (data !== true) throw new HttpError(429, "Hay demasiados intentos. Espera un minuto e intenta de nuevo.");
  }
}

export function backendAuth(config: Backend, route: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("apikey", config.key);
  headers.set("origin", config.url);
  return fetch(`${config.url}/auth/${route}`, {
    ...init, headers, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000),
  });
}

export function userData(config: Backend, token: string, route: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("apikey", config.key);
  headers.set("authorization", `Bearer ${token}`);
  return fetch(`${config.url}/rest/${route}`, {
    ...init, headers, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10000),
  });
}
