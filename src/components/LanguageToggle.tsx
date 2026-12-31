import type { Locale } from "@/shared/locale";

export type LanguageToggleProps = {
  locale: Locale;
  onChange: (next: Locale) => void;
  tone?: "light" | "dark";
};

/** Selector compacto ES / EN para la parte superior de todas las barras de navegación. */
export function LanguageToggle({ locale, onChange, tone = "light" }: LanguageToggleProps) {
  return (
    <div
      className={`lang-toggle${tone === "dark" ? " lang-toggle-dark" : ""}`}
      role="group"
      aria-label={locale === "en" ? "Language" : "Idioma"}
    >
      <button
        type="button"
        lang="es"
        title="Español"
        className={`lang-btn${locale === "es" ? " on" : ""}`}
        aria-pressed={locale === "es"}
        onClick={() => onChange("es")}
      >
        ES
      </button>
      <button
        type="button"
        lang="en"
        title="English"
        className={`lang-btn${locale === "en" ? " on" : ""}`}
        aria-pressed={locale === "en"}
        onClick={() => onChange("en")}
      >
        EN
      </button>
    </div>
  );
}
