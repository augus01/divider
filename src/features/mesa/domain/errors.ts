import { failureMessage } from "@/shared/errors";

type Failure = { message: string; code?: string };

/** La base responde con textos fijos que hacen de código: se traducen aquí y en ningún otro lugar. */
const CLOSE_ERRORS: Record<string, string> = {
  "not host": "Solo el anfitrión puede cerrar la cuenta.",
  "bill not open": "La cuenta ya estaba cerrada.",
  "members mismatch": "Alguien entró recién a la salida. Revisa y vuelve a cerrar.",
  "unclaimed items": "Quedan gastos sin asignar. Asígnalos y vuelve a cerrar.",
  "receipt in review": "Hay una boleta sin terminar. Termínala o quítala antes de cerrar.",
  "claims changed": "Alguien cambió sus gastos. Revisa los montos y vuelve a cerrar.",
  "sum below total": "Los montos no alcanzan al total de la boleta.",
};

export const closeErrorMessage = (error: Failure) =>
  CLOSE_ERRORS[error.message] ?? failureMessage(error, "No pudimos cerrar la cuenta. Intenta de nuevo.");

export const claimErrorMessage = (error: Failure) => failureMessage(error, "No pudimos guardar el cambio. Intenta de nuevo.");

export const joinErrorMessage = (error: Failure) => error.message.includes("not found")
  ? "No encontramos una salida abierta con ese código."
  : failureMessage(error, "No pudimos entrar a la salida. Intenta de nuevo.");
