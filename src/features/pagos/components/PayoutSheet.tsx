import { useRef, useState, type FormEvent } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { SheetClose } from "@/components/SheetClose";
import { PAYOUT_FORM_NOTICE } from "@/shared/retention";
import { parsePayout } from "../domain/parsePayout";
import { describePayout, missingFields, payoutText, type PayoutDetails } from "../domain/payout";

type Props = {
  trigger: HTMLButtonElement;
  initial?: PayoutDetails;
  onSave: (details: PayoutDetails) => Promise<string | null>;
  onDismiss: () => void;
};

const PLACEHOLDER = "Nombre: Pedro Soto\nRUT: 12.345.678-5\nBanco: Banco de Chile\nTipo de cuenta: Corriente\nNúmero de cuenta: 1234567\nCorreo: pedro@correo.cl";

/** Lo que se leyó del texto, para revisarlo antes de guardar, y lo que falta. */
function Reading({ details }: { details: PayoutDetails }) {
  const rows = describePayout(details);
  const missing = missingFields(details);
  const invalid = new Set(missing.map(({ field }) => field));
  return (
    <div className="payout-reading" aria-live="polite">
      {rows.length > 0 && (
        <dl aria-label="Datos leídos">
          {rows.map(({ field, label, value }) => (
            <div key={field} className={invalid.has(field) ? "invalid" : undefined}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      )}
      {missing.length > 0 && (
        <ul className="field-error" aria-label="Datos por corregir">
          {missing.map(({ field, missing: what }) => <li key={field}>{what || "Revisa el correo."}</li>)}
        </ul>
      )}
    </div>
  );
}

/** Un solo campo para pegar los datos como los entrega el banco. El código los separa. */
export function PayoutSheet({ trigger, initial, onSave, onDismiss }: Props) {
  const [text, setText] = useState(() => (initial ? payoutText(initial) : ""));
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const details = parsePayout(text);
  const written = text.trim() !== "";
  const canSave = written && missingFields(details).length === 0;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (savingRef.current || !canSave) return;
    savingRef.current = true;
    setSaving(true); setFailure(null);
    try {
      const error = await onSave(details);
      if (error) setFailure(error);
      else onDismiss();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <ModalSheet labelledBy="payout-title" trigger={trigger} onDismiss={onDismiss} dismissible={!saving}>
      <form className="sheet payout-sheet" onSubmit={(e) => void submit(e)}>
        <div className="sheet-head">
          <h2 id="payout-title">Tus datos de transferencia</h2>
          <SheetClose onClick={onDismiss} />
        </div>
        <label className="payout-field">
          <span>Pega aquí el texto completo que te da tu banco</span>
          <textarea className="field" data-sheet-focus rows={6} maxLength={2000} value={text} disabled={saving} placeholder={PLACEHOLDER}
            autoComplete="off" spellCheck={false} onChange={(e) => setText(e.target.value)} />
        </label>
        <p className="muted">El RUT, la cédula o el RIF son opcionales.</p>
        {written && <Reading details={details} />}
        {failure && <div className="error" role="alert">{failure}</div>}
        <button type="submit" className="btn btn-primary btn-block" disabled={saving || !canSave}>
          {saving && <span className="spinner" />} Guardar datos
        </button>
        <p className="muted payout-privacy">{PAYOUT_FORM_NOTICE}</p>
      </form>
    </ModalSheet>
  );
}
