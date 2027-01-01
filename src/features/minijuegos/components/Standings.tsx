import type { Member } from "@/features/cuenta";
import { useLocale } from "@/shared/useLocale";
import { COIN_SIDE_TEXT, DIFFICULTY_TEXT, gameTitle } from "../domain/gameCopy";
import { coinWon, computeLeaderboard, computeTableLeaderboard, GAMES, GAME_KINDS, isChanceGame, roundDifficulty, type GameRound, type GameScore } from "../domain/games";
import { MINIGAMES_UI } from "../domain/uiCopy";

type StandingsProps = {
  rounds: GameRound[]; scores: GameScore[]; members: Member[]; uid: string; onSelectRound: (roundId: string) => void;
};

/** Tabla general de la salida e historial de sus rondas. */
export function Standings({ rounds, scores, members, uid, onSelectRound }: StandingsProps) {
  const locale = useLocale();
  const t = MINIGAMES_UI[locale];
  const standings = computeTableLeaderboard(rounds, scores, members);
  const label = (u: string, n: string) => (u === uid ? t.you : n);
  const memberName = (u: string | null | undefined) => {
    if (!u) return t.playerFallback;
    const found = members.find((m) => m.user_id === u);
    return label(u, found?.name ?? t.playerFallback);
  };

  function roundSummary(rd: GameRound) {
    const rb = computeLeaderboard(rd, scores, members);
    if (rd.game === "ruleta") return t.rouletteHistory(memberName(rd.target_user_id));
    if (rd.game === "moneda") {
      const target = memberName(rd.target_user_id);
      if (!rd.coin_result) return t.coinWaitHistory(target);
      return t.coinDoneHistory(target, Boolean(coinWon(rd)), COIN_SIDE_TEXT[locale][rd.coin_result].toLowerCase());
    }
    const top = rb.winners[0];
    const playerCount = rb.done.length + rb.pending.length;
    return top
      ? `${t.bestRankPrefix(GAMES[rd.game].ranked)} ${label(top.uid, top.name)} (${top.ms} ms) · ${rb.done.length}/${playerCount}`
      : t.inProgressHistory(playerCount);
  }

  return (
    <div className="stack" style={{ gap: 16 }}>
      <ol className="list" style={{ margin: 0, padding: 0, listStyle: "none" }} aria-label={t.standingsAria}>
        {standings.map((s, idx) => {
          const first = idx === 0 && s.roundsPlayed > 0;
          const bests = GAME_KINDS
            .filter((g) => !isChanceGame(g) && s.bestByGame[g] != null)
            .map((g) => `${gameTitle(g, locale)}: ${s.bestByGame[g]} ms`);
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
                      ? t.chanceOnlySub
                      : t.noScoresYetSub}
                </p>
              </div>
              <div style={{ textAlign: "right" }}>
                <p className="num" style={{ fontSize: 18, fontWeight: 600 }}>{t.winsLabel(s.wins)}</p>
                <p className="sub num">{t.roundsLabel(s.roundsPlayed)}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <div>
        <p className="eyebrow" style={{ marginBottom: 10 }}>{t.roundHistory}</p>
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
                    {t.roundTab(num)} · {gameTitle(rd.game, locale)}
                    {!isChanceGame(rd.game) && roundDifficulty(rd) === "dificil" ? ` · ${DIFFICULTY_TEXT[locale].dificil}` : ""}
                  </p>
                  <p className="sub num">{roundSummary(rd)}</p>
                </div>
                <span className="pill pill-gray">{t.viewBtn}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
