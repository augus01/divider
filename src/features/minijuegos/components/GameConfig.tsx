import { GAMES, type CastigoKind, type GameKind } from "../domain/games";

const OPTIONS: { kind: CastigoKind; t: string; d: string }[] = [
  { kind: "none", t: "Sin recargo", d: "Solo el ranking" },
  { kind: "recargo", t: "Con recargo", d: "El último paga un % extra sobre lo suyo y los demás se lo reparten como descuento. El total no cambia" },
];
const fieldset = { border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 } as const;

type Config = { game: GameKind; kind: CastigoKind; pct: number };

/** Elección del juego y del recargo. Solo la usa el anfitrión. */
export function GameConfig({ config, onChange }: { config: Config; onChange: (patch: Partial<Config>) => void }) {
  return (
    <>
      <fieldset style={fieldset}>
        <legend className="eyebrow" style={{ marginBottom: 12, padding: 0 }}>Juego</legend>
        {(Object.keys(GAMES) as GameKind[]).map((g) => {
          const on = config.game === g;
          const { t, d } = GAMES[g];
          return (
            <div key={g} className={`option${on ? " on" : ""}`}>
              <label className="head" style={{ cursor: "pointer" }}>
                <input type="radio" name="juego" className="sr-only" checked={on} onChange={() => onChange({ game: g })} />
                <span className="radio" aria-hidden="true" />
                <span className="t">{t}<span className="d" style={{ display: "block", fontWeight: 400 }}>{d}</span></span>
              </label>
            </div>
          );
        })}
      </fieldset>

      {GAMES[config.game].ranked && (
        <fieldset style={fieldset}>
          <legend className="eyebrow" style={{ marginBottom: 12, padding: 0 }}>Recargo opcional</legend>
          {OPTIONS.map((o) => {
            const on = config.kind === o.kind;
            return (
              <div key={o.kind} className={`option${on ? " on" : ""}`}>
                <label className="head" style={{ cursor: "pointer" }}>
                  <input type="radio" name="castigo" className="sr-only" checked={on} onChange={() => onChange({ kind: o.kind })} />
                  <span className="radio" aria-hidden="true" />
                  <span className="t">{o.t}<span className="d" style={{ display: "block", fontWeight: 400 }}>{o.d}</span></span>
                </label>
                {on && o.kind === "recargo" && (
                  <div className="row" style={{ gap: 8 }} role="group" aria-label="Porcentaje del recargo">
                    {[5, 10, 15, 20].map((p) => (
                      <button key={p} type="button" className={`pct num${config.pct === p ? " on" : ""}`} aria-pressed={config.pct === p}
                        onClick={() => onChange({ kind: "recargo", pct: p })}>{p}%</button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </fieldset>
      )}
    </>
  );
}
