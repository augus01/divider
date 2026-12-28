import { useState } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { SheetClose } from "@/components/SheetClose";
import type { CastigoKind } from "../domain/games";

type Recargo = { kind: CastigoKind; pct: number };
type Props = { value: Recargo; applies: boolean; onChange: (patch: Recargo) => void };

const PCTS = [5, 10, 15, 20];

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
          <div className="sheet">
            <div className="sheet-head">
              <h2 id="recargo-title" style={{ fontSize: 20 }}>Recargo al último</h2>
              <SheetClose onClick={close} />
            </div>
            <div className="recargo-options" role="group" aria-label="Recargo">
              <button type="button" className={`pct${on ? "" : " on"}`} aria-pressed={!on} onClick={() => onChange({ kind: "none", pct: value.pct })}>Sin recargo</button>
              {PCTS.map((p) => {
                const picked = on && value.pct === p;
                return (
                  <button key={p} type="button" className={`pct num${picked ? " on" : ""}`} aria-pressed={picked}
                    onClick={() => onChange({ kind: "recargo", pct: p })}>{p}%</button>
                );
              })}
            </div>
            <button type="button" className="btn btn-primary btn-block" data-sheet-focus onClick={close}>Listo</button>
          </div>
        </ModalSheet>
      )}
    </>
  );
}
