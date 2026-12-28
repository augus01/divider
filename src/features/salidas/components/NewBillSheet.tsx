import { useState } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { storedName } from "@/shared/storedName";
import { useNewBill } from "../hooks/useNewBill";

/** Pide el nombre antes de abrir una mesa nueva. */
export function NewBillSheet({ trigger, demo, onDismiss }: { trigger: HTMLButtonElement; demo: boolean; onDismiss: () => void }) {
  const [name, setName] = useState(storedName.get());
  const { busy, error, setError, create } = useNewBill();

  function submit() {
    const n = name.trim();
    if (!n) return setError("Escribe tu nombre para que la mesa sepa quién eres.");
    storedName.set(n);
    void create(n, demo);
  }

  return (
    <ModalSheet labelledBy="ask-title" trigger={trigger} onDismiss={onDismiss} dismissible={!busy}>
      <form className="sheet" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <h2 id="ask-title" style={{ fontSize: 28, letterSpacing: "-.03em" }}>¿Cómo te llamas?</h2>
        <p className="lede" style={{ fontSize: 15 }}>{demo ? "Así te ve la mesa. Cargamos una boleta de ejemplo para que la dividas con tu grupo." : "Así te ve la mesa. Después fotografías la boleta."}</p>
        <label className="field-label">
          <span className="eyebrow">Tu nombre</span>
          <input className="field" data-sheet-focus value={name} maxLength={40} placeholder="Ej: Cata" autoComplete="given-name"
            onChange={(e) => setName(e.target.value)} />
        </label>
        {error && <div className="error">{error}</div>}
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy && <span className="spinner" />} Abrir la mesa
        </button>
        <button className="btn btn-ghost btn-block" type="button" onClick={onDismiss} disabled={busy}>Cancelar</button>
      </form>
    </ModalSheet>
  );
}
