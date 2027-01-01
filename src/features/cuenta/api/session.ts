import { api } from "@/infrastructure/http";
import { failureMessage } from "@/shared/errors";
import { SHARED_COPY } from "@/shared/i18n";
import { getLocale } from "@/shared/locale";

export type SessionInfo = { uid: string | null; hasDemoProfile: boolean };

let checking: Promise<SessionInfo> | undefined;

export function checkSession(): Promise<SessionInfo> {
  checking ??= api<{ uid: string | null; hasDemoProfile?: boolean }>("session").then(({ data, error }) => {
    if (error) throw new Error(failureMessage(error, SHARED_COPY[getLocale()].sessionCheckError));
    return { uid: data.uid, hasDemoProfile: Boolean(data.hasDemoProfile) };
  }).finally(() => { checking = undefined; });
  return checking;
}

let starting: Promise<string> | undefined;

export function ensureSession(): Promise<string> {
  starting ??= api<{ uid: string }>("session/guest", { method: "POST" }).then(({ data, error }) => {
    const locale = getLocale();
    if (error) throw new Error(error.status === 429
      ? (locale === "en"
        ? "Too many attempts. Wait a minute and try again."
        : "Hubo demasiados intentos. Espera un minuto e intenta de nuevo.")
      : failureMessage(error, SHARED_COPY[locale].sessionGuestError));
    return data.uid;
  }).finally(() => { starting = undefined; });
  return starting;
}
