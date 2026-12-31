import type { Member } from "@/features/cuenta";
import { coinWon, computeLeaderboard, computeTableLeaderboard, DIFFICULTY_LABEL, GAMES, GAME_KINDS, isChanceGame, roundDifficulty, type GameRound, type GameScore } from "../domain/games";

type StandingsProps = {
  rounds: GameRound[]; scores: GameScore[]; members: Member[]; uid: string; onSelectRound: (roundId: string) => void;
};

/** Tabla general de la mesa e historial de sus rondas. */
export function Standings({ rounds, scores, members, uid, onSelectRound }: StandingsProps) {
  const standings = computeTableLeaderboard(rounds, scores, members);
  const label = (u: string, n: string) => (u === uid ? "Tú" : n);
  const memberName = (u: string | null | undefined) => {
    if (!u) return "Jugador";
    const found = members.find((m) => m.user_id === u);
    return label(u, found?.name ?? "Jugador");
  };

  function roundSummary(rd: GameRound) {
    const rb = computeLeaderboard(rd, scores, members);
    if (rd.game === "ruleta") {
      return `No paga ${memberName(rd.target_user_id)}`;
    }
    if (rd.game === "moneda") {
      const target = memberName(rd.target_user_id);
      if (!rd.coin_result) return `Esperando lanzamiento de ${target}`;
      return coinWon(rd)
        ? `${target} no paga (${rd.coin_result})`
        : `${target} paga doble (${rd.coin_result})`;
    }
    const top = rb.winners[0];
    const playerCount = rb.done.length + rb.pending.length;
    return top
      ? `${GAMES[rd.game].ranked ? "1.º" : "Mejor"} ${label(top.uid, top.name)} (${top.ms} ms) · ${rb.done.length}/${playerCount}`
      : `En curso · 0/${playerCount}`;
  }

  return (
    <div className="stack" style={{ gap: 16 }}>
      <ol className="list" style={{ margin: 0, padding: 0, listStyle: "none" }} aria-label="Tabla general del grupo">
        {standings.map((s, idx) => {
          const first = idx === 0 && s.roundsPlayed > 0;
          const bests = GAME_KINDS
            .filter((g) => !isChanceGame(g) && s.bestByGame[g] != null)
            .map((g) => `${GAMES[g].t}: ${s.bestByGame[g]} ms`);
          return (
            <li
              key={s.uid}
              className="list-row"
              style={{ justifyContent: "flex-start", gap: 14, background: first ? "var(--menta-soft)" : undefined }}
            >
              <span className="mono" style={{ width: 28, fontSize: 14, fontWeight: 500, color: first ? "var(--menta-ink)" : "var(--muted)" }}>
                {String(idx + 1).padStart(2, "0")}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p className="name">{label(s.uid, s.name)}</p>
                <p className="sub num">
                  {bests.length > 0
                    ? bests.join(" · ")
                    : s.roundsPlayed > 0
                      ? "Solo rondas de azar"
                      : "Sin puntajes aún"}
                </p>
              </div>
              <div style={{ textAlign: "right" }}>
                <p className="num" style={{ fontSize: 18, fontWeight: 600 }}>
                  {s.wins} {s.wins === 1 ? "victoria" : "victorias"}
                </p>
                <p className="sub num">{s.roundsPlayed} {s.roundsPlayed === 1 ? "ronda" : "rondas"}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <div>
        <p className="eyebrow" style={{ marginBottom: 10 }}>Historial de rondas</p>
        <div className="list">
          {rounds.map((rd, idx) => {
            const num = rounds.length - idx;
            return (
              <button
                key={rd.id}
                type="button"
                className="list-row row-btn"
                style={{ width: "100%" }}
                onClick={() => onSelectRound(rd.id)}
              >
                <div style={{ minWidth: 0 }}>
                  <p className="name">
                    Ronda {num} · {GAMES[rd.game].t}
                    {!isChanceGame(rd.game) && roundDifficulty(rd) === "dificil" ? ` · ${DIFFICULTY_LABEL.dificil}` : ""}
                  </p>
                  <p className="sub num">{roundSummary(rd)}</p>
                </div>
                <span className="pill pill-gray">Ver</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
