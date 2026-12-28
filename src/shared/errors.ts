import { MAX_AMOUNT } from "@functions/parse-receipt/normalize.ts";
import { money } from "./format";

export const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

export const MAX_AMOUNT_MESSAGE = `El monto no puede superar ${money(MAX_AMOUNT)}.`;

type Failure = { message: string; code?: string };

const KNOWN: [RegExp, string][] = [
  [/out of range|amount_limit/, MAX_AMOUNT_MESSAGE],
  [/bill closed/, "La cuenta ya está cerrada."],
  [/not host/, "Solo el anfitrión puede hacer este cambio."],
  [/not authenticated|JWT/, "Tu sesión venció. Recarga la página e intenta de nuevo."],
  [/failed to fetch|networkerror|load failed/i, "No hay conexión. Revisa tu internet e intenta de nuevo."],
];

/** Lo que responden la base o la red nunca se muestra tal cual: se traduce a un texto conocido o al de `fallback`. */
export function failureMessage(error: Failure, fallback: string) {
  if (error.code === "22003") return MAX_AMOUNT_MESSAGE;
  return KNOWN.find(([pattern]) => pattern.test(error.message))?.[1] ?? fallback;
}
