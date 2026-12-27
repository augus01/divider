import { useState } from "react";

const PRESETS = [0, 10];
const MAX = 100;

/** Propina de una boleta: 0%, 10% u otro porcentaje. Con `confirm`, el porcentaje propio se aplica al tocar Guardar. */
export function TipPicker({ value, onChange, disabled, label, confirm }: {
  value: number; onChange: (pct: number) => void; disabled?: boolean; label: string; confirm?: boolean;
}) {
  const [text, setText] = useState<string | null>(null);
  const custom = text !== null || !PRESETS.includes(value);
  const shown = text ?? String(value);
  const pct = Math.min(MAX, Number(shown));

  return (
    <div className="tip-picker" role="group" aria-label={label}>
      <span>Propina</span>
      {PRESETS.map((preset) => (
        <button key={preset} type="button" className="tip-option" disabled={disabled} aria-pressed={!custom && value === preset}
          onClick={() => { setText(null); if (value !== preset) onChange(preset); }}>{preset}%</button>
      ))}
      {custom ? (
        <>
          <span className="tip-custom">
            <input inputMode="numeric" autoFocus={text !== null} aria-label={`${label}, porcentaje`} value={shown} placeholder="0" disabled={disabled}
              onChange={(e) => {
                const next = e.target.value.replace(/\D/g, "").slice(0, 3);
                const capped = next && String(Math.min(MAX, Number(next)));
                setText(capped);
                if (!confirm) onChange(Number(capped));
              }} />%
          </span>
          {confirm && text !== null && (
            <button type="button" className="btn btn-primary btn-sm" disabled={disabled || text === ""}
              onClick={() => { setText(null); if (pct !== value) onChange(pct); }}>Guardar</button>
          )}
        </>
      ) : (
        <button type="button" className="tip-option" disabled={disabled} aria-pressed={false} onClick={() => setText("")}>Otra</button>
      )}
    </div>
  );
}
