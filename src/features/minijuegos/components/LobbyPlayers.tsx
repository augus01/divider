import { useLocale } from "@/shared/useLocale";
import type { LobbyRow } from "../domain/lobby";
import { MINIGAMES_UI } from "../domain/uiCopy";

/** Integrantes de la salida con su estado en la sala, en vivo. */
export function LobbyPlayers({ rows, readyCount, total, uid }: { rows: LobbyRow[]; readyCount: number; total: number; uid: string }) {
  const t = MINIGAMES_UI[useLocale()];
  return (
    <section className="lobby-players" aria-label={t.lobbyPlayersAria}>
      <div className="lobby-players-head">
        <p className="eyebrow">{t.membersHeader(readyCount, total)}</p>
        <span className="muted" style={{ fontSize: 12 }}>{t.liveBadge}</span>
      </div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {rows.map((p) => {
          const ready = p.state === "ready";
          return (
            <li key={p.uid} className="list-row" data-state={p.state}>
              <div className="row" style={{ minWidth: 0 }}>
                <span className={`lobby-avatar${ready ? " ready" : ""}`} aria-hidden="true">{p.name.trim().charAt(0).toUpperCase()}</span>
                <div style={{ minWidth: 0 }}>
                  <p className="name" style={{ overflowWrap: "anywhere" }}>{p.name}{p.isHost ? t.hostTag : ""}{p.uid === uid ? t.youParen : ""}</p>
                  <p className="sub">{t.stateSub[p.state]}</p>
                </div>
              </div>
              <span className={`pill ${ready ? "pill-menta" : "pill-gray"}`} style={{ gap: 6 }}>
                <span className={`lobby-dot ${ready ? "ready" : "wait"}`} aria-hidden="true" />
                {ready ? t.stateReady : p.state === "away" ? t.stateAway : t.stateWaiting}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
