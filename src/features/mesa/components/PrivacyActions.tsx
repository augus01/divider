import { useId, useState } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { failureMessage } from "@/shared/errors";
import { go } from "@/shared/navigation";
import { anonymizeMyData, deleteBill } from "../api/mesa";

const ACTIONS = {
  delete: {
    label: "Borrar esta salida",
    title: "¿Borrar esta salida?",
    detail: "Se borrarán la salida, sus datos y las fotos de las boletas. No se puede deshacer.",
    error: "No pudimos borrar la salida. Intenta de nuevo.",
  },
  anonymize: {
    label: "Borrar mis datos",
    title: "¿Borrar tus datos?",
    detail: "Se borrarán tus datos de transferencia y tu nombre cambiará a Invitado. Los montos no cambiarán.",
    error: "No pudimos borrar tus datos. Intenta de nuevo.",
  },
};
type Action = keyof typeof ACTIONS;
type Props = { billId: string; canDelete: boolean; canAnonymize: boolean; reload: () => Promise<void> };

export function PrivacyActions({ billId, canDelete, canAnonymize, reload }: Props) {
  const id = useId();
  const [confirmation, setConfirmation] = useState<{ action: Action; trigger: HTMLButtonElement } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!canDelete && !canAnonymize) return null;

  function ask(action: Action, trigger: HTMLButtonElement) {
    setError(null);
    setConfirmation({ action, trigger });
  }

  async function confirm(action: Action) {
    if (busy) return;
    setBusy(true);
    setError(null);
    const { error } = await (action === "delete" ? deleteBill(billId) : anonymizeMyData(billId));
    if (error) {
      setError(failureMessage(error, ACTIONS[action].error));
    } else if (action === "delete") {
      setConfirmation(null);
      go("/");
    } else {
      await reload();
      setConfirmation(null);
    }
    setBusy(false);
  }

  return (
    <section aria-label="Acciones de privacidad">
      {canDelete && <button type="button" className="link-btn" onClick={(e) => ask("delete", e.currentTarget)}>{ACTIONS.delete.label}</button>}
      {canAnonymize && <button type="button" className="link-btn" onClick={(e) => ask("anonymize", e.currentTarget)}>{ACTIONS.anonymize.label}</button>}
      {confirmation && (
        <ModalSheet labelledBy={id} trigger={confirmation.trigger} onDismiss={() => setConfirmation(null)} dismissible={!busy}>
          <div className="sheet">
            <h2 id={id}>{ACTIONS[confirmation.action].title}</h2>
            <p className="ink-2">{ACTIONS[confirmation.action].detail}</p>
            {error && <div className="error" role="alert">{error}</div>}
            <button data-sheet-focus type="button" className="btn btn-ghost btn-block" disabled={busy} onClick={() => setConfirmation(null)}>Cancelar</button>
            <button type="button" className="btn btn-brasa btn-block" disabled={busy} onClick={() => void confirm(confirmation.action)}>
              {busy && <span className="spinner" />} {ACTIONS[confirmation.action].label}
            </button>
          </div>
        </ModalSheet>
      )}
    </section>
  );
}
