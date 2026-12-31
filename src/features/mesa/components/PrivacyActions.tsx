import { useId, useRef, useState } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { failureMessage } from "@/shared/errors";
import { anonymizeMyData } from "../api/mesa";

const LABEL = "Borrar mis datos";
type Props = { billId: string; canAnonymize: boolean; reload: () => Promise<void> };

export function PrivacyActions({ billId, canAnonymize, reload }: Props) {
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
        setError(failureMessage(error, "No pudimos borrar tus datos. Intenta de nuevo."));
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
    <section aria-label="Acciones de privacidad">
      <button type="button" className="link-btn" onClick={(e) => { setError(null); setTrigger(e.currentTarget); }}>{LABEL}</button>
      {trigger && (
        <ModalSheet labelledBy={id} trigger={trigger} onDismiss={() => setTrigger(null)} dismissible={!busy}>
          <div className="sheet">
            <h2 id={id}>¿Borrar tus datos?</h2>
            <p className="ink-2">Se borrarán tus datos de transferencia y tu nombre cambiará a Invitado. Los montos no cambiarán.</p>
            {error && <div className="error" role="alert">{error}</div>}
            <button data-sheet-focus type="button" className="btn btn-ghost btn-block" disabled={busy} onClick={() => setTrigger(null)}>Cancelar</button>
            <button type="button" className="btn btn-brasa btn-block" disabled={busy} onClick={() => void confirm()}>
              {busy && <span className="spinner" />} {LABEL}
            </button>
          </div>
        </ModalSheet>
      )}
    </section>
  );
}
