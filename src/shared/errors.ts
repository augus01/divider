import { money } from "./format";
import { getLocale, type Locale } from "./locale";
import { MAX_AMOUNT } from "./receipt";

export const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

export const MAX_AMOUNT_MESSAGE = `El monto no puede superar ${money(MAX_AMOUNT)}.`;

export function maxAmountMessage(locale: Locale = getLocale()) {
  return locale === "en"
    ? `Amount cannot exceed ${money(MAX_AMOUNT)}.`
    : MAX_AMOUNT_MESSAGE;
}

type Failure = { message: string; code?: string; status?: number };

const SESSION_EXPIRED: Record<Locale, string> = {
  es: "Tu sesión venció. Recarga la página e intenta de nuevo.",
  en: "Your session expired. Reload the page and try again.",
};

const KNOWN: Record<Locale, [RegExp, string][]> = {
  es: [
    [/out of range|amount_limit/, MAX_AMOUNT_MESSAGE],
    [/bill closed/, "La salida ya está cerrada."],
    [/not payer/, "El anfitrión cambió quién pagó. Recarga la página."],
    [/bill not closed/, "La salida todavía no está cerrada."],
    [/payout details expired/, "Venció el plazo para guardar los datos de transferencia."],
    [/no pending transfers/, "Ya no quedan transferencias pendientes para ti."],
    [/not host/, "Solo el anfitrión puede hacer este cambio."],
    [/not authenticated|JWT|sesión venció/i, SESSION_EXPIRED.es],
    [/failed to fetch|networkerror|load failed/i, "No hay conexión. Revisa tu internet e intenta de nuevo."],
  ],
  en: [
    [/out of range|amount_limit/, `Amount cannot exceed ${money(MAX_AMOUNT)}.`],
    [/bill closed/, "This outing is already closed."],
    [/not payer/, "The host changed who paid. Reload the page."],
    [/bill not closed/, "This outing is not closed yet."],
    [/payout details expired/, "The window to save bank transfer details has expired."],
    [/no pending transfers/, "You have no pending transfers left."],
    [/not host/, "Only the host can make this change."],
    [/not authenticated|JWT|sesión venció/i, SESSION_EXPIRED.en],
    [/failed to fetch|networkerror|load failed/i, "No internet connection. Check your network and try again."],
  ],
};

/** Lo que responden la base o la red nunca se muestra tal cual: se traduce a un texto conocido o al de `fallback`. */
export function failureMessage(error: Failure, fallback: string, locale: Locale = getLocale()) {
  if (error.code === "22003") return maxAmountMessage(locale);
  if (error.status === 401) return SESSION_EXPIRED[locale];
  return KNOWN[locale].find(([pattern]) => pattern.test(error.message))?.[1] ?? fallback;
}
