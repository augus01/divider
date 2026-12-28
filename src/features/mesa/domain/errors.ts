/** La base responde con textos fijos que hacen de código: se traducen aquí y en ningún otro lugar. */
const CLOSE_ERRORS: Record<string, string> = {
  "not host": "Solo el anfitrión puede cerrar la mesa.",
  "bill not open": "La mesa ya estaba cerrada.",
  "members mismatch": "Alguien entró recién a la mesa. Revisa y vuelve a cerrar.",
  "unclaimed items": "Faltan ítems por reclamar. Revisa la mesa y vuelve a cerrar.",
  "receipt in review": "Hay una boleta sin terminar. Termínala o quítala antes de cerrar.",
  "claims changed": "Los reclamos cambiaron. Revisa la mesa y vuelve a cerrar.",
  "sum below total": "Los montos no alcanzan al total de la boleta.",
};

export const closeErrorMessage = (code: string) => CLOSE_ERRORS[code] ?? code;

export const claimErrorMessage = (code: string) =>
  code.includes("bill closed") ? "La mesa ya está cerrada." : `No pudimos actualizar el reclamo: ${code}`;

export const joinErrorMessage = (code: string) =>
  code.includes("not found") ? "No encontramos una mesa abierta con ese código." : code;
