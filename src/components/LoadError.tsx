import { SHARED_COPY } from "@/shared/i18n";
import { setLocale } from "@/shared/locale";
import { appHref } from "@/shared/navigation";
import { useLocale } from "@/shared/useLocale";
import { LanguageToggle } from "./LanguageToggle";
import { Brand } from "./Logo";

/** Pantalla de error recuperable: dice qué no cargó y deja reintentar. */
export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  const locale = useLocale();
  const t = SHARED_COPY[locale];
  return (
    <main className="app">
      <header className="topbar">
        <Brand />
        <LanguageToggle locale={locale} onChange={setLocale} />
      </header>
      <div className="error" role="alert">{t.loadErrorText(what)}</div>
      <button type="button" className="btn btn-primary btn-block" onClick={onRetry}>{t.retry}</button>
      <a href={appHref("/salidas")} className="btn btn-ghost btn-block">{t.loadErrorFallbackLink}</a>
    </main>
  );
}
