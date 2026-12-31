import { useRef, useState } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { SheetClose } from "@/components/SheetClose";
import { ensureSession } from "@/features/cuenta";
import { failureMessage } from "@/shared/errors";
import { go } from "@/shared/navigation";
import { storedName } from "@/shared/storedName";
import { useLocale } from "@/shared/useLocale";
import { createGroup } from "../api/grupos";
import { GRUPOS_COPY } from "../domain/copy";

type Props = {
  trigger: HTMLButtonElement;
  onSession: (uid: string) => void;
  onDismiss: () => void;
};

/** Crea un grupo recurrente con nombre usando la misma sesión de invitado. */
export function NewGroupSheet({ trigger, onSession, onDismiss }: Props) {
  const locale = useLocale();
  const t = GRUPOS_COPY[locale];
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
        setError(failureMessage(reqError ?? { message: "" }, t.createGroupError));
        return;
      }
      onDismiss();
      go(`/grupos/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.createGroupError);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <ModalSheet labelledBy="new-group-title" trigger={trigger} onDismiss={onDismiss}>
      <form className="sheet" onSubmit={(e) => { void submit(e); }}>
        <div className="sheet-head">
          <h2 id="new-group-title" style={{ fontSize: 20 }}>{t.newGroup}</h2>
          <SheetClose onClick={onDismiss} />
        </div>
        <p className="ink-2" style={{ fontSize: 14 }}>{t.newGroupDesc}</p>
        <div className="stack" style={{ gap: 12, marginTop: 14 }}>
          <label className="field-label">
            <span className="eyebrow">{t.groupNameLabel}</span>
            <input
              className="field"
              type="text"
              maxLength={60}
              placeholder={t.groupNamePlaceholder}
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              data-sheet-focus
              required
            />
          </label>
          <label className="field-label">
            <span className="eyebrow">{t.memberNameLabel}</span>
            <input
              className="field"
              type="text"
              maxLength={40}
              placeholder={t.memberNamePlaceholder}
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
            {busy ? t.creatingGroup : t.createGroupBtn}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
