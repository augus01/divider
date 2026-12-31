import { useRef, useState } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { SheetClose } from "@/components/SheetClose";
import { ensureSession } from "@/features/cuenta";
import { failureMessage } from "@/shared/errors";
import { go } from "@/shared/navigation";
import { storedName } from "@/shared/storedName";
import { createGroup } from "../api/grupos";

type Props = {
  trigger: HTMLButtonElement;
  onSession: (uid: string) => void;
  onDismiss: () => void;
};

/** Crea un grupo recurrente con nombre usando la misma sesión de invitado. */
export function NewGroupSheet({ trigger, onSession, onDismiss }: Props) {
  const [groupName, setGroupName] = useState("");
  const [memberName, setMemberName] = useState(() => storedName.get());
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const g = groupName.trim();
    const m = memberName.trim();
    if (!g || !m || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const uid = await ensureSession();
      onSession(uid);
      storedName.set(m);
      const { data, error: reqError } = await createGroup(g, m);
      if (reqError || !data) {
        setError(failureMessage(reqError ?? { message: "" }, "No pudimos crear el grupo. Intenta de nuevo."));
        return;
      }
      onDismiss();
      go(`/grupos/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos crear el grupo. Intenta de nuevo.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <ModalSheet labelledBy="new-group-title" trigger={trigger} onDismiss={onDismiss}>
      <form className="sheet" onSubmit={(e) => { void submit(e); }}>
        <div className="sheet-head">
          <h2 id="new-group-title" style={{ fontSize: 20 }}>Nuevo grupo</h2>
          <SheetClose onClick={onDismiss} />
        </div>
        <p className="ink-2" style={{ fontSize: 14 }}>
          Guarda a quienes salen seguido para abrir salidas en un toque y ver el saldo acumulado.
        </p>
        <div className="stack" style={{ gap: 12, marginTop: 14 }}>
          <label className="field-label">
            <span className="eyebrow">Nombre del grupo</span>
            <input
              className="field"
              type="text"
              maxLength={60}
              placeholder="Ej. Los del lab"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              data-sheet-focus
              required
            />
          </label>
          <label className="field-label">
            <span className="eyebrow">Tu nombre en el grupo</span>
            <input
              className="field"
              type="text"
              maxLength={40}
              placeholder="Ej. Augusto"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              required
            />
          </label>
          {error && <div className="error" role="alert">{error}</div>}
          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={busy || !groupName.trim() || !memberName.trim()}
          >
            {busy ? "Creando grupo…" : "Crear grupo"}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
