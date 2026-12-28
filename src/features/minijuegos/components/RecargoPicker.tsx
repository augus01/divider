import { useState } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { SheetClose } from "@/components/SheetClose";
import type { CastigoKind } from "../domain/games";

type Recargo = { kind: CastigoKind; pct: number };
type Props = { value: Recargo; applies: boolean; onChange: (patch: Recargo) => void };

const PCTS = [5, 10, 15, 20];
const OPTIONS: { kind: CastigoKind; t: string; d: string }[] = [
  { kind: "none", t: "Sin recargo", d: "Solo el ranking" },
  { kind: "recargo", t: "Con recargo", d: "El último paga un % extra sobre lo suyo y los demás se lo reparten como descuento. El total no cambia" },
];

/** Botón del lobby que abre el menú del recargo. Solo lo usa el anfitrión. */
export function RecargoPicker({ value, applies, onChange }: Props) {
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const on = applies && value.kind === "recargo";
  const close = () => setTrigger(null);
  return (
    <>
      <button type="button" className="lobby-recargo" disabled={!applies} onClick={(e) => setTrigger(e.currentTarget)}>
        <span>Recargo</span>
        <span className="v num">{!applies ? "No aplica en este juego" : on ? `${value.pct}% al último` : "Sin recargo"}</span>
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
                const picked = (o.kind === "recargo") === on;
                return (
                  <div key={o.kind} className={`option${picked ? " on" : ""}`}>
                    <label className="head" style={{ cursor: "pointer" }}>
                      <input type="radio" name="castigo" className="sr-only" checked={picked} onChange={() => onChange({ kind: o.kind, pct: value.pct })} />
                      <span className="radio" aria-hidden="true" />
                      <span className="t">{o.t}<span className="d" style={{ display: "block", fontWeight: 400 }}>{o.d}</span></span>
                    </label>
                    {picked && o.kind === "recargo" && (
                      <div className="row" style={{ gap: 8 }} role="group" aria-label="Porcentaje del recargo">
                        {PCTS.map((p) => (
                          <button key={p} type="button" className={`pct num${value.pct === p ? " on" : ""}`} aria-pressed={value.pct === p}
                            onClick={() => onChange({ kind: "recargo", pct: p })}>{p}%</button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </fieldset>
            <button type="button" className="btn btn-primary btn-block" data-sheet-focus onClick={close}>Listo</button>
          </div>
        </ModalSheet>
      )}
    </>
  );
}
