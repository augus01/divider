import type { LobbyRow } from "../domain/lobby";

const SUB: Record<LobbyRow["state"], string> = {
  ready: "En sala y listo",
  present: "Conectado, falta que confirme",
  away: "Fuera de la sala, no cuenta para partir",
};

/** Integrantes de la mesa con su estado en la sala, en vivo. */
export function LobbyPlayers({ rows, readyCount, total, uid }: { rows: LobbyRow[]; readyCount: number; total: number; uid: string }) {
  return (
    <section className="lobby-players" aria-label="Integrantes en la sala">
      <div className="lobby-players-head">
        <p className="eyebrow">Integrantes ({readyCount}/{total})</p>
        <span className="muted" style={{ fontSize: 12 }}>En vivo</span>
      </div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {rows.map((p) => {
          const ready = p.state === "ready";
          return (
            <li key={p.uid} className="list-row" data-state={p.state}>
              <div className="row" style={{ minWidth: 0 }}>
                <span className={`lobby-avatar${ready ? " ready" : ""}`} aria-hidden="true">{p.name.trim().charAt(0).toUpperCase()}</span>
                <div style={{ minWidth: 0 }}>
                  <p className="name" style={{ overflowWrap: "anywhere" }}>{p.name}{p.isHost ? " · Anfitrión" : ""}{p.uid === uid ? " (Tú)" : ""}</p>
                  <p className="sub">{SUB[p.state]}</p>
                </div>
              </div>
              <span className={`pill ${ready ? "pill-menta" : "pill-gray"}`} style={{ gap: 6 }}>
                <span className={`lobby-dot ${ready ? "ready" : "wait"}`} aria-hidden="true" />
                {ready ? "Listo" : p.state === "away" ? "Fuera" : "Esperando"}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
