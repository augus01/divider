import { useRef, useState, type FormEvent } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { SheetClose } from "@/components/SheetClose";
import type { Locale } from "@/shared/locale";
import { payoutFormNotice } from "@/shared/retention";
import { useLocale } from "@/shared/useLocale";
import { PAGOS_COPY } from "../domain/copy";
import { parsePayout } from "../domain/parsePayout";
import { describePayout, missingFields, payoutText, type PayoutDetails } from "../domain/payout";

type Props = {
  trigger: HTMLButtonElement;
  initial?: PayoutDetails;
  onSave: (details: PayoutDetails) => Promise<string | null>;
  onDismiss: () => void;
};

/** Lo que se leyó del texto, para revisarlo antes de guardar, y lo que falta. */
function Reading({ details, locale }: { details: PayoutDetails; locale: Locale }) {
  const t = PAGOS_COPY[locale];
  const rows = describePayout(details, locale);
  const missing = missingFields(details, locale);
  const invalid = new Set(missing.map(({ field }) => field));
  return (
    <div className="payout-reading" aria-live="polite">
      {rows.length > 0 && (
        <dl aria-label={t.parsedAria}>
          {rows.map(({ field, label, value }) => (
            <div key={field} className={invalid.has(field) ? "invalid" : undefined}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      )}
      {missing.length > 0 && (
        <ul className="field-error" aria-label={t.fixAria}>
          {missing.map(({ field, missing: what }) => <li key={field}>{what || t.checkEmail}</li>)}
        </ul>
      )}
    </div>
  );
}

/** Un solo campo para pegar los datos como los entrega el banco. El código los separa. */
export function PayoutSheet({ trigger, initial, onSave, onDismiss }: Props) {
  const locale = useLocale();
  const t = PAGOS_COPY[locale];
  const [text, setText] = useState(() => (initial ? payoutText(initial, locale) : ""));
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const details = parsePayout(text);
  const written = text.trim() !== "";
  const canSave = written && missingFields(details, locale).length === 0;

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
          <h2 id="payout-title">{t.sheetTitle}</h2>
          <SheetClose onClick={onDismiss} />
        </div>
        <label className="payout-field">
          <span>{t.pasteLabel}</span>
          <textarea className="field" data-sheet-focus rows={6} maxLength={2000} value={text} disabled={saving} placeholder={t.placeholder}
            autoComplete="off" spellCheck={false} onChange={(e) => setText(e.target.value)} />
        </label>
        <p className="muted">{t.optionalDocHint}</p>
        {written && <Reading details={details} locale={locale} />}
        {failure && <div className="error" role="alert">{failure}</div>}
        <button type="submit" className="btn btn-primary btn-block" disabled={saving || !canSave}>
          {saving && <span className="spinner" />} {t.saveBtn}
        </button>
        <p className="muted payout-privacy">{payoutFormNotice(locale)}</p>
      </form>
    </ModalSheet>
  );
}
