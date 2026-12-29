import { useId, useState, type FormEvent, type ReactNode } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { SheetClose } from "@/components/SheetClose";
import { PAYOUT_FORM_NOTICE } from "@/shared/retention";
import { ACCOUNT_TYPES, BANKS, checkPayout, EMPTY_PAYOUT, type PayoutDetails, type PayoutErrors, type PayoutForm } from "../domain/payout";
import { formatRut } from "../domain/rut";

type Props = {
  trigger: HTMLButtonElement;
  initial?: PayoutDetails;
  onSave: (details: PayoutDetails) => Promise<string | null>;
  onDismiss: () => void;
};
type FieldProps = { id: string; "aria-invalid"?: true; "aria-describedby"?: string };

function Field({ label, error, children }: { label: string; error?: string; children: (props: FieldProps) => ReactNode }) {
  const id = useId();
  return (
    <div className="payout-field">
      <label htmlFor={id}>{label}</label>
      {children({ id, ...(error ? { "aria-invalid": true, "aria-describedby": `${id}-error` } : {}) })}
      {error && <p id={`${id}-error`} className="field-error">{error}</p>}
    </div>
  );
}

function Options({ values, placeholder }: { values: string[]; placeholder: string }) {
  return <><option value="" disabled>{placeholder}</option>{values.map((v) => <option key={v}>{v}</option>)}</>;
}

/** Formulario con los datos bancarios de quien recibe las transferencias. */
export function PayoutSheet({ trigger, initial = EMPTY_PAYOUT, onSave, onDismiss }: Props) {
  const [form, setForm] = useState<PayoutForm>(() => ({
    holder_name: initial.holder_name, rut: formatRut(initial.rut ?? ""), bank: initial.bank,
    account_type: initial.account_type, account_number: initial.account_number, email: initial.email,
  }));
  const [errors, setErrors] = useState<PayoutErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const bind = (field: keyof PayoutDetails) => ({
    name: field, value: form[field], disabled: saving,
    onChange: (e: { target: { value: string } }) => {
      const { value } = e.target;
      setForm((f) => ({ ...f, [field]: value }));
      setErrors((current) => ({ ...current, [field]: undefined }));
    },
  });

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const { value, errors: found } = checkPayout(form);
    setErrors(found);
    const [first] = Object.keys(found);
    if (first) {
      e.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setSaving(true); setFailure(null);
    const error = await onSave(value);
    setSaving(false);
    if (error) setFailure(error);
    else onDismiss();
  }

  return (
    <ModalSheet labelledBy="payout-title" trigger={trigger} onDismiss={onDismiss} dismissible={!saving}>
      <form className="sheet payout-sheet" noValidate onSubmit={(e) => void submit(e)}>
        <div className="sheet-head">
          <h2 id="payout-title">Tus datos de transferencia</h2>
          <SheetClose onClick={onDismiss} />
        </div>
        <Field label="Nombre del titular" error={errors.holder_name}>
          {(a) => <input {...a} {...bind("holder_name")} className="field" data-sheet-focus maxLength={80} autoComplete="name" />}
        </Field>
        <Field label="RUT (opcional)" error={errors.rut}>
          {(a) => <input {...a} {...bind("rut")} className="field" maxLength={14} placeholder="12.345.678-5" autoComplete="off"
            onBlur={() => setForm((f) => ({ ...f, rut: formatRut(f.rut) }))} />}
        </Field>
        <Field label="Banco" error={errors.bank}>
          {(a) => <select {...a} {...bind("bank")} className="field"><Options values={BANKS} placeholder="Elige el banco" /></select>}
        </Field>
        <Field label="Tipo de cuenta" error={errors.account_type}>
          {(a) => <select {...a} {...bind("account_type")} className="field"><Options values={ACCOUNT_TYPES} placeholder="Elige el tipo" /></select>}
        </Field>
        <Field label="Número de cuenta" error={errors.account_number}>
          {(a) => <input {...a} {...bind("account_number")} className="field" inputMode="numeric" maxLength={24} autoComplete="off" />}
        </Field>
        <Field label="Correo" error={errors.email}>
          {(a) => <input {...a} {...bind("email")} className="field" type="email" maxLength={120} autoComplete="email" />}
        </Field>
        {failure && <div className="error" role="alert">{failure}</div>}
        <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
          {saving && <span className="spinner" />} Guardar datos
        </button>
        <p className="ink-2">{PAYOUT_FORM_NOTICE}</p>
      </form>
    </ModalSheet>
  );
}
