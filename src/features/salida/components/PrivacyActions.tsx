import { useId, useRef, useState } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { failureMessage } from "@/shared/errors";
import { useLocale } from "@/shared/useLocale";
import { anonymizeMyData } from "../api/salida";
import { SALIDA_COPY } from "../domain/copy";

type Props = { billId: string; canAnonymize: boolean; reload: () => Promise<void> };

export function PrivacyActions({ billId, canAnonymize, reload }: Props) {
  const t = SALIDA_COPY[useLocale()];
  const id = useId();
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  if (!canAnonymize) return null;

  async function confirm() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const { error } = await anonymizeMyData(billId);
      if (error) {
        setError(failureMessage(error, t.deleteMyDataError));
      } else {
        await reload();
        setTrigger(null);
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <section aria-label={t.privacyActionsAria}>
      <button type="button" className="link-btn" onClick={(e) => { setError(null); setTrigger(e.currentTarget); }}>{t.deleteMyData}</button>
      {trigger && (
        <ModalSheet labelledBy={id} trigger={trigger} onDismiss={() => setTrigger(null)} dismissible={!busy}>
          <div className="sheet">
            <h2 id={id}>{t.deleteMyDataTitle}</h2>
            <p className="ink-2">{t.deleteMyDataBody}</p>
            {error && <div className="error" role="alert">{error}</div>}
            <button data-sheet-focus type="button" className="btn btn-ghost btn-block" disabled={busy} onClick={() => setTrigger(null)}>{t.cancel}</button>
            <button type="button" className="btn btn-brasa btn-block" disabled={busy} onClick={() => void confirm()}>
              {busy && <span className="spinner" />} {t.deleteMyData}
            </button>
          </div>
        </ModalSheet>
      )}
    </section>
  );
}
