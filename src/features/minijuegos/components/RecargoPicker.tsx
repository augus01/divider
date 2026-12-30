import { useState } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { SheetClose } from "@/components/SheetClose";
import { money } from "@/shared/format";
import { MAX_AMOUNT } from "@/shared/receipt";
import type { CastigoKind } from "../domain/games";

type Recargo = { kind: CastigoKind; pct: number; amount: number | null };
type Props = {
  value: Recargo;
  applies: boolean;
  disabledLabel?: string;
  currency: string;
  onChange: (patch: Recargo) => void;
};

const PCTS = [5, 10, 15, 20];
const AMOUNTS = [1000, 2000, 5000, 10000];
const OPTIONS: { kind: CastigoKind; t: string; d: string }[] = [
  { kind: "none", t: "Sin recargo", d: "Solo el ranking" },
  { kind: "recargo", t: "Porcentaje", d: "El último paga un % extra sobre lo suyo y los demás se lo reparten como descuento. El total no cambia" },
  { kind: "monto", t: "Monto fijo", d: "El último paga un monto fijo y los demás se lo reparten como descuento. Si hay empate, se divide entre los últimos" },
];

/** Botón del lobby que abre el menú del recargo. Solo lo usa el anfitrión. */
export function RecargoPicker({ value, applies, disabledLabel, currency, onChange }: Props) {
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const currentKind: CastigoKind = applies ? value.kind : "none";
  const amount = value.amount ?? 2000;
  const close = () => setTrigger(null);

  const summary = !applies
    ? (disabledLabel ?? "No aplica en este juego")
    : currentKind === "recargo"
      ? `${value.pct}% al último`
      : currentKind === "monto"
        ? value.amount && value.amount > 0
          ? `${money(value.amount, currency)} al último`
          : "Ingresa un monto"
        : "Sin recargo";

  const invalidFixed = currentKind === "monto" && (!value.amount || value.amount < 1);

  return (
    <>
      <button type="button" className="lobby-recargo" disabled={!applies} onClick={(e) => setTrigger(e.currentTarget)}>
        <span>Recargo</span>
        <span className="v num">{summary}</span>
      </button>
      {trigger && (
        <ModalSheet labelledBy="recargo-title" trigger={trigger} onDismiss={close}>
          <div className="sheet lobby-sheet">
            <div className="sheet-head">
              <h2 id="recargo-title" style={{ fontSize: 20 }}>Recargo al último</h2>
              <SheetClose onClick={close} />
            </div>
            <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              <legend className="sr-only">Recargo</legend>
              {OPTIONS.map((o) => {
                const picked = o.kind === currentKind;
                return (
                  <div key={o.kind} className={`option${picked ? " on" : ""}`}>
                    <label className="head" style={{ cursor: "pointer" }}>
                      <input
                        type="radio"
                        name="castigo"
                        className="sr-only"
                        checked={picked}
                        onChange={() => onChange({
                          kind: o.kind,
                          pct: value.pct,
                          amount: o.kind === "monto" ? (value.amount && value.amount > 0 ? value.amount : 2000) : value.amount,
                        })}
                      />
                      <span className="radio" aria-hidden="true" />
                      <span className="t">{o.t}<span className="d" style={{ display: "block", fontWeight: 400 }}>{o.d}</span></span>
                    </label>
                    {picked && o.kind === "recargo" && (
                      <div className="row" style={{ gap: 8 }} role="group" aria-label="Porcentaje del recargo">
                        {PCTS.map((p) => (
                          <button
                            key={p}
                            type="button"
                            className={`pct num${value.pct === p ? " on" : ""}`}
                            aria-pressed={value.pct === p}
                            onClick={() => onChange({ kind: "recargo", pct: p, amount: value.amount })}
                          >
                            {p}%
                          </button>
                        ))}
                      </div>
                    )}
                    {picked && o.kind === "monto" && (
                      <div className="stack" style={{ gap: 8 }}>
                        <div className="row" style={{ gap: 8, flexWrap: "wrap" }} role="group" aria-label="Monto fijo sugerido">
                          {AMOUNTS.map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              className={`pct num${value.amount === preset ? " on" : ""}`}
                              aria-pressed={value.amount === preset}
                              onClick={() => onChange({ kind: "monto", pct: value.pct, amount: preset })}
                            >
                              {money(preset, currency)}
                            </button>
                          ))}
                        </div>
                        <label className="fixed-amount-field">
                          <span className="sr-only">Otro monto fijo</span>
                          <span aria-hidden="true">$</span>
                          <input
                            inputMode="numeric"
                            aria-label="Monto fijo del recargo"
                            placeholder={String(amount)}
                            value={value.amount == null ? "" : String(value.amount)}
                            onChange={(e) => {
                              const digits = e.target.value.replace(/\D/g, "").slice(0, 9);
                              const next = digits ? Math.min(MAX_AMOUNT, Number(digits)) : null;
                              onChange({ kind: "monto", pct: value.pct, amount: next });
                            }}
                          />
                        </label>
                      </div>
                    )}
                  </div>
                );
              })}
            </fieldset>
            <button type="button" className="btn btn-primary btn-block" data-sheet-focus disabled={invalidFixed} onClick={close}>Listo</button>
          </div>
        </ModalSheet>
      )}
    </>
  );
}
