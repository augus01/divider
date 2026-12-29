export async function copyText(text: string): Promise<string> {
  try {
    await navigator.clipboard.writeText(text);
    return "Datos copiados";
  } catch {
    return "No pudimos copiar los datos.";
  }
}

/** Comparte un texto con el menú del teléfono; si no existe, lo copia. Devuelve el aviso para mostrar, si hace falta. */
export async function shareText(text: string): Promise<string | null> {
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return null;
    } catch (error) {
      if ((error as Error | null)?.name === "AbortError") return null;
    }
  }
  return copyText(text);
}
