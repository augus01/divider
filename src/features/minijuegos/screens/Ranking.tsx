import { useState } from "react";
import { LoadError } from "@/components/LoadError";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { closingAmounts, computeSplit, TableShell, useTable, type Member } from "@/features/cuenta";
import { SHARED_COPY } from "@/shared/i18n";
import { go } from "@/shared/navigation";
import { useLocale } from "@/shared/useLocale";
import { ChanceParticipants, PayoutPanel } from "../components/RoundOutcome";
import { Standings } from "../components/Standings";
import { DIFFICULTY_TEXT, gameTitle, gameUnit } from "../domain/gameCopy";
import { computeLeaderboard, GAMES, isChanceGame, latestCompletedRound, playsRound, roundDifficulty, wasMemberAtRound, type GameRound } from "../domain/games";
import { computeRoundSurcharge } from "../domain/payout";
import { MINIGAMES_UI } from "../domain/uiCopy";
import { useDemoGames } from "../hooks/useDemoGames";
import { markRoundSeen, useFollowHost, useRound } from "../hooks/useRound";

type Tab = "round" | "table";

export function Ranking({ billId, uid, resultsOnly = false }: { billId: string; uid: string; resultsOnly?: boolean }) {
  const locale = useLocale();
  const { data, error, reload } = useTable(billId);
  const me = data?.members.find((m) => m.user_id === uid);
  if (!data && error) return <LoadError what={SHARED_COPY[locale].billWhat} onRetry={() => void reload()} />;
  // Quien solo mira una salida cerrada no es integrante y ve los resultados igual.
  if (!data || (!me && data.bill.status !== "closed")) return <ScreenSkeleton variant="lobby" label={MINIGAMES_UI[locale].loading} />;
  const split = computeSplit(data.items, data.claims, data.members, data.receipts);
  const totals = closingAmounts(split, data.members);
  return (
    <TableShell data={data} uid={uid} tab="juegos">
      <View
        billId={billId}
        uid={uid}
        resultsOnly={resultsOnly}
        name={me?.name ?? ""}
        isMember={Boolean(me)}
        joinedAt={me?.joined_at}
        members={data.members}
        parts={split.owed}
        totals={totals}
        closedAt={data.bill.closed_at}
        currency={data.bill.currency}
        isHostDemo={Boolean(data.bill.is_demo && data.bill.host_id === uid && data.bill.status === "open")}
      />
    </TableShell>
  );
}

function View({ billId, uid, resultsOnly, name, isMember, joinedAt, members, parts, totals, closedAt, currency, isHostDemo }: {
  billId: string; uid: string; resultsOnly: boolean; name: string; isMember: boolean; joinedAt?: string;
  members: Member[]; parts: Record<string, number>; totals: Record<string, number>; closedAt?: string | null; currency: string;
  isHostDemo: boolean;
}) {
  const locale = useLocale();
  const t = MINIGAMES_UI[locale];
  const r = useRound(billId, uid, name, isMember);
  const [tab, setTab] = useState<Tab>("round");
  const [selectedRoundId, setSelectedRoundId] = useState<string | null>(null);

  useDemoGames({
    billId,
    isHostDemo,
    mode: "round",
    members,
    latestRound: r.latestRound,
    scores: r.scores,
    reloadRounds: r.reload,
  });

  useFollowHost(r, billId, go, { enabled: !closedAt, joinedAt });

  const label = (u: string, n: string) => (u === uid ? t.you : n);

  if (r.loading) return <ScreenSkeleton variant="lobby" label={t.loadingRanking} />;
  if (r.error && !r.rounds.length) return <LoadError what={t.gamesWhat} onRetry={() => void r.reload()} />;

  if (!r.rounds.length) {
    return (
      <main className="app">
        <div style={{ marginTop: 4 }}>
          <h1 className="h-screen">{t.rankingTitle}</h1>
          <p className="lede" style={{ marginTop: 10 }}>{t.noRoundsYet}</p>
        </div>
        <div className="stack" style={{ marginTop: "auto", gap: 12 }}>
          {!closedAt && <button className="btn btn-primary btn-block" onClick={() => go(`/b/${billId}/ronda`)}>{t.goToRoom}</button>}
          <button className="btn btn-ghost btn-block" onClick={() => go(`/b/${billId}`)}>{t.backToOuting}</button>
        </div>
      </main>
    );
  }

  const activeRound = r.rounds.find((x) => x.id === selectedRoundId) ?? r.rounds[0];
  const roundNumber = r.rounds.length - r.rounds.findIndex((x) => x.id === activeRound.id);
  const isLatest = activeRound.id === r.rounds[0].id;
  const game = activeRound.game;
  const chance = isChanceGame(game);
  const difficulty = roundDifficulty(activeRound);
  const ranked = GAMES[game].ranked;
  const board = computeLeaderboard(activeRound, r.scores, members);
  const playerCount = board.done.length + board.pending.length;
  const atClose = ({ created_at }: { created_at: string }) => !closedAt || Date.parse(created_at) <= Date.parse(closedAt);
  const billRounds = r.rounds.filter(atClose);
  const billScores = r.scores.filter(atClose);
  const settlementRoundId = latestCompletedRound(billRounds, billScores, members)?.round.id;
  const payoutFor = (round: GameRound) => atClose(round)
    ? computeRoundSurcharge(computeLeaderboard(round, billScores, members), round, parts, totals)
    : null;
  const surchargeInfo = payoutFor(activeRound);
  const myRoundScore = r.myScore(activeRound.id);

  let guestPayout = resultsOnly && tab === "round" && surchargeInfo
    ? { round: activeRound, number: roundNumber, info: surchargeInfo }
    : null;
  if (resultsOnly && !guestPayout) {
    for (const [index, round] of r.rounds.entries()) {
      const info = payoutFor(round);
      if (!info) continue;
      guestPayout = { round, number: r.rounds.length - index, info };
      break;
    }
  }

  const canEnterCoin = !closedAt && isLatest && game === "moneda" && !activeRound.coin_result && playsRound(uid, joinedAt, activeRound);
  const canPlayTimed = !closedAt && !chance && !myRoundScore && isLatest && wasMemberAtRound(joinedAt, activeRound);

  return (
    <main className="app">
      <div style={{ marginTop: 4 }}>
        <h1 className="h-screen">{t.rankingTitle}</h1>
        <p className="eyebrow" style={{ marginTop: 8 }}>
          {tab === "round"
            ? t.roundMeta(roundNumber, gameTitle(game, locale), !chance ? DIFFICULTY_TEXT[locale][difficulty] : null, playerCount)
            : t.tableMeta(r.rounds.length)}
        </p>
      </div>

      <div className="tabs" role="tablist" aria-label={t.rankingTabsAria}>
        <button type="button" role="tab" aria-selected={tab === "round"} className={`tab${tab === "round" ? " on" : ""}`} onClick={() => setTab("round")}>
          {t.roundTab(roundNumber)}
        </button>
        <button type="button" role="tab" aria-selected={tab === "table"} className={`tab${tab === "table" ? " on" : ""}`} onClick={() => setTab("table")}>
          {t.overallTab(r.rounds.length)}
        </button>
      </div>

      {guestPayout && (
        <PayoutPanel
          round={guestPayout.round}
          number={guestPayout.number}
          info={guestPayout.info}
          uid={uid}
          currency={currency}
          activeForClose={guestPayout.round.id === settlementRoundId}
          guest
        />
      )}

      {tab === "round" ? (
        <>
          {(canPlayTimed || canEnterCoin) && (
            <button
              className="btn btn-primary btn-block"
              onClick={() => { markRoundSeen(billId, activeRound.id); go(`/b/${billId}/reflejos`); }}
            >
              {canEnterCoin ? t.enterFlipBtn : t.playGameBtn(gameTitle(game, locale))}
            </button>
          )}

          {chance ? (
            <ChanceParticipants round={activeRound} board={board} payout={surchargeInfo} uid={uid} currency={currency} />
          ) : (
            <ol className="list" style={{ margin: 0, padding: 0, listStyle: "none" }} aria-live="polite">
              {board.done.map((p) => {
                const isLast = board.tiedLast.some((item) => item.uid === p.uid);
                const first = p.rank === 1;
                return (
                  <li
                    key={p.uid}
                    className="list-row"
                    style={{ justifyContent: "flex-start", gap: 14, background: first ? "var(--menta-soft)" : undefined }}
                  >
                    <span
                      className="mono"
                      style={{ width: 28, fontSize: 14, fontWeight: 500, color: first ? "var(--menta-ink)" : isLast ? "var(--brasa-ink)" : "var(--muted)" }}
                    >
                      {String(p.rank).padStart(2, "0")}
                    </span>
                    <span className="row" style={{ flex: 1, gap: 8, minWidth: 0 }}>
                      <span style={{ fontSize: 17, fontWeight: 600, letterSpacing: "-.01em" }}>{label(p.uid, p.name)}</span>
                      {isLast && <span className="pill pill-brasa">{t.lastPill}</span>}
                    </span>
                    <span className="num" style={{ fontSize: 24, fontWeight: 500, letterSpacing: "-.02em" }}>
                      {p.ms}
                      <span style={{ marginLeft: 4, fontSize: 13, fontWeight: 400, color: "var(--ink-2)" }}>{gameUnit(game, locale)}</span>
                    </span>
                  </li>
                );
              })}
              {board.pending.map((p) => (
                <li key={p.uid} className="list-row">
                  <span style={{ fontSize: 17, fontWeight: 600, paddingLeft: 42 }}>{label(p.uid, p.name)}</span>
                  <span className="row muted" style={{ fontSize: 14 }}>
                    <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> {t.playingPill}
                  </span>
                </li>
              ))}
            </ol>
          )}

          {!ranked && !chance && board.done.length > 0 && (
            <section className="panel">
              <p className="eyebrow" style={{ fontWeight: 500 }}>{gameTitle("latido", locale)}{!board.allDone && t.partialSuffix}</p>
              <p className="num" style={{ marginTop: 10, fontSize: 48, fontWeight: 500, lineHeight: 1, letterSpacing: "-.04em", color: "var(--menta-on-panel)" }}>
                {board.syncPct}%
              </p>
              <p style={{ marginTop: 10, fontSize: 14, lineHeight: 1.45, color: "#b3b3ba" }}>
                {t.groupSyncLine(board.avgMs)}
              </p>
            </section>
          )}

          {!resultsOnly && surchargeInfo && (
            <PayoutPanel
              round={activeRound}
              number={roundNumber}
              info={surchargeInfo}
              uid={uid}
              currency={currency}
              activeForClose={activeRound.id === settlementRoundId}
              guest={false}
            />
          )}

          {!chance && board.pending.length > 0 && (
            <p className="lede" style={{ fontSize: 15 }}>{t.waitingGroup(board.done.length, playerCount)}</p>
          )}
          {!chance && board.allDone && playerCount === 1 && (
            <p className="lede" style={{ fontSize: 15 }}>{t.playedSolo}</p>
          )}
        </>
      ) : (
        <Standings rounds={r.rounds} scores={r.scores} members={members} uid={uid}
          onSelectRound={(id) => { setSelectedRoundId(id); setTab("round"); }} />
      )}

      {r.error && <div className="error" role="alert">{r.error}</div>}

      <div className="stack" style={{ marginTop: "auto", gap: 12 }}>
        {(resultsOnly ? guestPayout : surchargeInfo) && <p className="eyebrow">{t.adjustmentOnceNote}</p>}
        <button className="btn btn-primary btn-block" onClick={() => go(`/b/${billId}/resumen`)}>{t.viewFinalSummary}</button>
        {!closedAt && (
          <button className="btn btn-ghost btn-block" onClick={() => go(`/b/${billId}/ronda`)}>{t.anotherRound}</button>
        )}
      </div>
    </main>
  );
}
