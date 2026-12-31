import { useEffect, useState } from "react";
import { SHARED_COPY } from "@/shared/i18n";
import { useLocale } from "@/shared/useLocale";
import { ModalSheet } from "./ModalSheet";

type Loaded = { data: Blob | null; error: { status?: number } | null };
type Props = { name: string; load: () => Promise<Loaded> };

/** Cuadrado con la foto de la boleta en miniatura; al tocarlo se abre en grande. */
export function PhotoThumb({ name, load }: Props) {
  const locale = useLocale();
  const t = SHARED_COPY[locale];
  const [trigger, setTrigger] = useState<HTMLElement | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ attempt: number; load: Props["load"]; src: string | null; removed: boolean } | null>(null);
  const current = loaded?.attempt === attempt && loaded.load === load ? loaded : null;

  useEffect(() => {
    let src: string | null = null;
    let gone = false;
    void load().then(({ data, error }) => {
      if (gone) return;
      src = data ? URL.createObjectURL(data) : null;
      setLoaded({ attempt, load, src, removed: error?.status === 404 });
    });
    return () => {
      gone = true;
      if (src) URL.revokeObjectURL(src);
    };
  }, [attempt, load]);

  return (
    <>
      <button type="button" className="receipt-thumb" aria-label={t.viewPhotoAria(name)} onClick={(e) => setTrigger(e.currentTarget)}>
        {current?.src ? <img src={current.src} alt="" /> : !current && <span className="spinner" aria-hidden="true" />}
        <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />
        </svg>
      </button>
      {trigger && (
        <ModalSheet labelledBy="photo-title" trigger={trigger} onDismiss={() => setTrigger(null)}>
          <div className="sheet photo-sheet">
            <h2 id="photo-title">{t.photoTitle(name)}</h2>
            {!current && <span className="spinner" role="status" aria-label={t.loadingPhotoAria} />}
            {current?.src && <img src={current.src} alt={t.photoAlt(name)} />}
            {current?.removed && <p role="status">{t.photoRemoved}</p>}
            {current && !current.src && !current.removed && (
              <>
                <div className="error" role="alert">{t.photoLoadError}</div>
                <button type="button" className="btn btn-primary btn-block" onClick={() => setAttempt(attempt + 1)}>{t.retry}</button>
              </>
            )}
            <button data-sheet-focus type="button" className="btn btn-ghost btn-block" onClick={() => setTrigger(null)}>{t.close}</button>
          </div>
        </ModalSheet>
      )}
    </>
  );
}
