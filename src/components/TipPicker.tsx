import { useState } from "react";
import { SHARED_COPY } from "@/shared/i18n";
import { MAX_AMOUNT } from "@/shared/receipt";
import { useLocale } from "@/shared/useLocale";

const PRESETS = [0, 10];
const MAX_PCT = 100;

export type TipValue = { tip_pct: number; tip_amount: number | null };

/** Propina de una boleta: 0%, 10%, otro porcentaje o el monto exacto leído de la boleta. */
export function TipPicker({ value, amount = null, onChange, disabled, label, confirm }: {
  value: number; amount?: number | null; onChange: (next: TipValue) => void; disabled?: boolean; label: string; confirm?: boolean;
}) {
  const locale = useLocale();
  const t = SHARED_COPY[locale];
  const [pctText, setPctText] = useState<string | null>(null);
  const [amountText, setAmountText] = useState<string | null>(null);
  const fixedMode = amountText !== null || (pctText === null && amount != null);
  const customPct = !fixedMode && (pctText !== null || !PRESETS.includes(value));
  const shownPct = pctText ?? String(value);
  const pct = Math.min(MAX_PCT, Number(shownPct));
  const shownAmount = amountText ?? (amount != null ? String(amount) : "");
  const parsedAmount = Math.min(MAX_AMOUNT, Number(shownAmount) || 0);

  return (
    <div className="tip-picker" role="group" aria-label={label}>
      <span>{t.tip}</span>
      {PRESETS.map((preset) => (
        <button key={preset} type="button" className="tip-option" disabled={disabled}
          aria-pressed={!fixedMode && !customPct && value === preset}
          onClick={() => {
            setPctText(null); setAmountText(null);
            if (amount != null || value !== preset) onChange({ tip_pct: preset, tip_amount: null });
          }}>{preset}%</button>
      ))}
      {fixedMode ? (
        <>
          <span className="tip-custom">
            $<input inputMode="numeric" style={{ width: 84 }} aria-label={t.tipAmountAria(label)} value={shownAmount} placeholder="0" disabled={disabled}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 9);
                const capped = digits ? String(Math.min(MAX_AMOUNT, Number(digits))) : "";
                setAmountText(capped);
                if (!confirm) onChange(capped ? { tip_pct: 0, tip_amount: Number(capped) } : { tip_pct: 0, tip_amount: null });
              }} />
          </span>
          {confirm && amountText !== null && (
            <button type="button" className="btn btn-primary btn-sm" disabled={disabled || amountText === ""}
              onClick={() => {
                setAmountText(null);
                if (parsedAmount !== amount) onChange(parsedAmount > 0 ? { tip_pct: 0, tip_amount: parsedAmount } : { tip_pct: 0, tip_amount: null });
              }}>{t.save}</button>
          )}
        </>
      ) : customPct ? (
        <>
          <span className="tip-custom">
            <input inputMode="numeric" autoFocus={pctText !== null} aria-label={t.tipPercentAria(label)} value={shownPct} placeholder="0" disabled={disabled}
              onChange={(e) => {
                const next = e.target.value.replace(/\D/g, "").slice(0, 3);
                const capped = next && String(Math.min(MAX_PCT, Number(next)));
                setPctText(capped);
                if (!confirm) onChange({ tip_pct: Number(capped), tip_amount: null });
              }} />%
          </span>
          {confirm && pctText !== null && (
            <button type="button" className="btn btn-primary btn-sm" disabled={disabled || pctText === ""}
              onClick={() => { setPctText(null); if (pct !== value || amount != null) onChange({ tip_pct: pct, tip_amount: null }); }}>{t.save}</button>
          )}
        </>
      ) : (
        <button type="button" className="tip-option" disabled={disabled} aria-pressed={false}
          onClick={() => { setAmountText(null); setPctText(""); }}>{t.tipOther}</button>
      )}
    </div>
  );
}
