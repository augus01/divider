import { MAX_AMOUNT } from "./receipt";
import { money } from "./format";

export const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

export const MAX_AMOUNT_MESSAGE = `El monto no puede superar ${money(MAX_AMOUNT)}.`;

type Failure = { message: string; code?: string; status?: number };

const SESSION_EXPIRED_MESSAGE = "Tu sesión venció. Recarga la página e intenta de nuevo.";

const KNOWN: [RegExp, string][] = [
  [/out of range|amount_limit/, MAX_AMOUNT_MESSAGE],
  [/bill closed/, "La salida ya está cerrada."],
  [/not payer/, "El anfitrión cambió quién pagó. Recarga la página."],
  [/bill not closed/, "La salida todavía no está cerrada."],
  [/payout details expired/, "Venció el plazo para guardar los datos de transferencia."],
  [/no pending transfers/, "Ya no quedan transferencias pendientes para ti."],
  [/not host/, "Solo el anfitrión puede hacer este cambio."],
  [/not authenticated|JWT|sesión venció/i, SESSION_EXPIRED_MESSAGE],
  [/failed to fetch|networkerror|load failed/i, "No hay conexión. Revisa tu internet e intenta de nuevo."],
];

/** Lo que responden la base o la red nunca se muestra tal cual: se traduce a un texto conocido o al de `fallback`. */
export function failureMessage(error: Failure, fallback: string) {
  if (error.code === "22003") return MAX_AMOUNT_MESSAGE;
  if (error.status === 401) return SESSION_EXPIRED_MESSAGE;
  return KNOWN.find(([pattern]) => pattern.test(error.message))?.[1] ?? fallback;
}
