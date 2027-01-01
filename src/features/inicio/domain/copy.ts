import type { Locale } from "@/shared/locale";
import { HOME_COPY_EN } from "./copyEn";
import { HOME_COPY_ES, type HomeCopy } from "./copyEs";

export type { HomeCopy, OccasionCopy, OccasionId, StakeId, StakeOption } from "./copyEs";

export const HOME_COPY: Record<Locale, HomeCopy> = {
  es: HOME_COPY_ES,
  en: HOME_COPY_EN,
};
