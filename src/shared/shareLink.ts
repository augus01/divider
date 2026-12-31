import { SHARED_COPY } from "./i18n";
import { getLocale } from "./locale";

export async function shareLink({ url, text }: { url: string; text: string }): Promise<string | null> {
  if (navigator.share) {
    try {
      await navigator.share({ title: "Divider", text, url });
      return null;
    } catch (error) {
      if ((error as Error | null)?.name === "AbortError") return null;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return SHARED_COPY[getLocale()].copiedLink;
  } catch {
    return url;
  }
}
