import { SHARED_COPY } from "@/shared/i18n";
import { useLocale } from "@/shared/useLocale";

/** Botón de cerrar para la cabecera de una hoja modal. */
export function SheetClose({ onClick }: { onClick: () => void }) {
  const locale = useLocale();
  return (
    <button type="button" className="sheet-close" aria-label={SHARED_COPY[locale].close} onClick={onClick}>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M3 3l10 10M13 3L3 13" />
      </svg>
    </button>
  );
}
