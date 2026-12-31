import { SHARED_COPY } from "./i18n";
import { getLocale } from "./locale";

export async function copyText(text: string): Promise<string> {
  const copy = SHARED_COPY[getLocale()];
  try {
    await navigator.clipboard.writeText(text);
    return copy.copiedData;
  } catch {
    return copy.copyDataError;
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
