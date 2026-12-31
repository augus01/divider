import { failureMessage } from "@/shared/errors";
import { api } from "@/infrastructure/http";

let checking: Promise<string | null> | undefined;

export function checkSession(): Promise<string | null> {
  checking ??= api<{ uid: string | null }>("session").then(({ data, error }) => {
    if (error) throw new Error(failureMessage(error, "No pudimos revisar tu sesión. Intenta de nuevo."));
    return data.uid;
  }).finally(() => { checking = undefined; });
  return checking;
}

let starting: Promise<string> | undefined;

export function ensureSession(): Promise<string> {
  starting ??= api<{ uid: string }>("session/guest", { method: "POST" }).then(({ data, error }) => {
    if (error) throw new Error(error.status === 429
      ? "Hubo demasiados intentos. Espera un minuto e intenta de nuevo."
      : failureMessage(error, "No pudimos iniciar tu sesión. Intenta de nuevo."));
    return data.uid;
  }).finally(() => { starting = undefined; });
  return starting;
}
