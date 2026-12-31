import type { Locale } from "@/shared/locale";
import { MINIGAMES_UI_EN } from "./uiCopyEn";
import { MINIGAMES_UI_ES, type MinigamesUiCopy } from "./uiCopyEs";

export type { MinigamesUiCopy };

export const MINIGAMES_UI: Record<Locale, MinigamesUiCopy> = {
  es: MINIGAMES_UI_ES,
  en: MINIGAMES_UI_EN,
};
