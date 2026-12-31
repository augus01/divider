export type Locale = "es" | "en";

export const LOCALE_STORAGE_KEY = "divider-locale";

export const DOCUMENT_META: Record<Locale, { lang: Locale; title: string; description: string }> = {
  es: {
    lang: "es",
    title: "Divider",
    description: "Divide las boletas de una salida con tu grupo.",
  },
  en: {
    lang: "en",
    title: "Divider",
    description: "Split outing receipts fairly with your group.",
  },
};

let current: Locale = "es";
const listeners = new Set<() => void>();

export function parseLocale(value: string | null | undefined): Locale | null {
  if (!value) return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === "es" || normalized === "en") return normalized;
  return null;
}

export function resolveInitialLocale(search = "", stored?: string | null): Locale {
  const fromQuery = parseLocale(new URLSearchParams(search).get("lang"));
  if (fromQuery) return fromQuery;
  return parseLocale(stored) ?? "es";
}

function readStoredLocale(): string | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage.getItem(LOCALE_STORAGE_KEY) : null;
  } catch {
    return null;
  }
}

function writeStoredLocale(locale: Locale) {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Si el navegador bloquea el almacenamiento, la preferencia sigue viva en memoria.
  }
}

/** Navegador mínimo que usa este módulo; así compila también para el servidor, que no tiene DOM. */
type Browser = {
  document?: {
    documentElement: { lang: string };
    title: string;
    querySelector: (selector: string) => { setAttribute: (name: string, value: string) => void } | null;
  };
  location?: { search: string };
};
const browser = () => globalThis as unknown as Browser;

function applyDocumentMeta(locale: Locale) {
  const doc = browser().document;
  if (!doc) return;
  const meta = DOCUMENT_META[locale];
  doc.documentElement.lang = meta.lang;
  doc.title = meta.title;
  doc.querySelector('meta[name="description"]')?.setAttribute("content", meta.description);
}

export function getLocale(): Locale {
  return current;
}

export function setLocale(next: Locale) {
  const parsed = parseLocale(next);
  if (!parsed) return;
  writeStoredLocale(parsed);
  applyDocumentMeta(parsed);
  if (parsed === current) return;
  current = parsed;
  for (const listener of listeners) listener();
}

export function subscribeLocale(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function initLocale(): Locale {
  const search = browser().location?.search ?? "";
  const fromQuery = parseLocale(new URLSearchParams(search).get("lang"));
  const next = resolveInitialLocale(search, readStoredLocale());
  if (fromQuery) writeStoredLocale(fromQuery);
  const changed = next !== current;
  current = next;
  applyDocumentMeta(current);
  if (changed) {
    for (const listener of listeners) listener();
  }
  return current;
}
