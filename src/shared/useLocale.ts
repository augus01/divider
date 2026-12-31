import { useSyncExternalStore } from "react";
import { getLocale, subscribeLocale, type Locale } from "./locale";

export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, getLocale, (): Locale => "es");
}
