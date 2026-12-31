import { useState } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { SheetClose } from "@/components/SheetClose";
import { useLocale } from "@/shared/useLocale";
import { MINIGAMES_UI } from "../domain/uiCopy";

type Player = { uid: string; name: string };
type Props = { players: Player[]; value: string; uid: string; onChange: (target: string) => void };

/** Selector del jugador que se la juega en Cara o sello. Solo lo usa el anfitrión. */
export function TargetPicker({ players, value, uid, onChange }: Props) {
  const t = MINIGAMES_UI[useLocale()];
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const current = players.find((p) => p.uid === value) ?? players[0];
  const labelOf = (p: Player) => (p.uid === uid ? `${p.name}${t.youParen}` : p.name);
  const close = () => setTrigger(null);

  return (
    <>
      <button
        type="button"
        className="lobby-recargo"
        disabled={players.length < 2}
        onClick={(e) => setTrigger(e.currentTarget)}
      >
        <span>{t.whoPlays}</span>
        <span className="v">{current ? labelOf(current) : t.noPlayers}</span>
      </button>
      {trigger && (
        <ModalSheet labelledBy="target-title" trigger={trigger} onDismiss={close}>
          <div className="sheet lobby-sheet">
            <div className="sheet-head">
              <h2 id="target-title" style={{ fontSize: 20 }}>{t.whoPlays}</h2>
              <SheetClose onClick={close} />
            </div>
            <p className="muted" style={{ fontSize: 14 }}>{t.targetDesc}</p>
            <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              <legend className="sr-only">{t.targetLegend}</legend>
              {players.map((p) => {
                const picked = p.uid === current?.uid;
                return (
                  <div key={p.uid} className={`option${picked ? " on" : ""}`}>
                    <label className="head" style={{ cursor: "pointer" }}>
                      <input
                        type="radio"
                        name="moneda-target"
                        className="sr-only"
                        checked={picked}
                        onChange={() => onChange(p.uid)}
                      />
                      <span className="radio" aria-hidden="true" />
                      <span className="t">{labelOf(p)}</span>
                    </label>
                  </div>
                );
              })}
            </fieldset>
            <button type="button" className="btn btn-primary btn-block" data-sheet-focus onClick={close}>{t.doneBtn}</button>
          </div>
        </ModalSheet>
      )}
    </>
  );
}
