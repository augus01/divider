import { useId, useRef, useState } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { deleteBill } from "@/features/cuenta";
import { failureMessage } from "@/shared/errors";
import { useLocale } from "@/shared/useLocale";
import { SALIDAS_COPY } from "../domain/copy";

type Props = {
  billId: string;
  name: string;
  variant: "live" | "past";
  onDeleted: (billId: string) => void;
};

/** Botón de papelera en el listado de Mis salidas: el anfitrión borra la salida tras confirmar. */
export function DeleteSalida({ billId, name, variant, onDeleted }: Props) {
  const locale = useLocale();
  const t = SALIDAS_COPY[locale];
  const id = useId();
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const label = t.deleteAria(name);

  async function confirm() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const { error } = await deleteBill(billId);
      if (error) return setError(failureMessage(error, t.deleteError));
      setTrigger(null);
      onDeleted(billId);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={`salida-delete salida-delete-${variant}`}
        aria-label={label}
        title={label}
        onClick={(e) => { setError(null); setTrigger(e.currentTarget); }}
      >
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
        </svg>
      </button>
      {trigger && (
        <ModalSheet labelledBy={id} trigger={trigger} onDismiss={() => setTrigger(null)} dismissible={!busy}>
          <div className="sheet">
            <h2 id={id}>{t.deleteTitle}</h2>
            <p className="ink-2">{t.deleteBody}</p>
            {error && <div className="error" role="alert">{error}</div>}
            <button data-sheet-focus type="button" className="btn btn-ghost btn-block" disabled={busy} onClick={() => setTrigger(null)}>{t.cancel}</button>
            <button type="button" className="btn btn-brasa btn-block" disabled={busy} onClick={() => void confirm()}>
              {busy && <span className="spinner" />} {t.deleteConfirm}
            </button>
          </div>
        </ModalSheet>
      )}
    </>
  );
}
