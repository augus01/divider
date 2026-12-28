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

export const closeErrorMessage = (code: string) => CLOSE_ERRORS[code] ?? code;

export const claimErrorMessage = (code: string) =>
  code.includes("bill closed") ? "La cuenta ya está cerrada." : `No pudimos guardar el cambio: ${code}`;

export const joinErrorMessage = (code: string) =>
  code.includes("not found") ? "No encontramos una salida abierta con ese código." : code;
