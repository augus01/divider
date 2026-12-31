import { useState } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { storedName } from "@/shared/storedName";
import { useLocale } from "@/shared/useLocale";
import { SALIDAS_COPY } from "../domain/copy";
import { useNewBill } from "../hooks/useNewBill";

/** Pide el nombre antes de abrir una mesa nueva. */
export function NewBillSheet({ trigger, demo, onDismiss, onSession }: {
  trigger: HTMLButtonElement; demo: boolean; onDismiss: () => void; onSession: (uid: string) => void;
}) {
  const locale = useLocale();
  const t = SALIDAS_COPY[locale];
  const [name, setName] = useState(storedName.get());
  const { busy, error, setError, create } = useNewBill(onSession);

  function submit() {
    const n = name.trim();
    if (!n) return setError(t.nameRequired);
    storedName.set(n);
    void create(n, demo);
  }

  return (
    <ModalSheet labelledBy="ask-title" trigger={trigger} onDismiss={onDismiss} dismissible={!busy}>
      <form className="sheet" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <h2 id="ask-title" style={{ fontSize: 28, letterSpacing: "-.03em" }}>{t.askTitle}</h2>
        <p className="lede" style={{ fontSize: 15 }}>{t.askSubtitle}</p>
        <label className="field-label">
          <span className="eyebrow">{t.yourName}</span>
          <input className="field" data-sheet-focus value={name} maxLength={40} placeholder={t.namePlaceholder} autoComplete="given-name"
            onChange={(e) => setName(e.target.value)} />
        </label>
        {error && <div className="error" role="alert">{error}</div>}
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy && <span className="spinner" />} {t.continueBtn}
        </button>
        <button className="btn btn-ghost btn-block" type="button" onClick={onDismiss} disabled={busy}>{t.cancel}</button>
      </form>
    </ModalSheet>
  );
}
