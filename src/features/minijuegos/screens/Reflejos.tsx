import { useEffect, useState } from "react";
import { LoadError } from "@/components/LoadError";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { useTable, type Member } from "@/features/cuenta";
import { money } from "@/shared/format";
import { SHARED_COPY } from "@/shared/i18n";
import { go } from "@/shared/navigation";
import { useLocale } from "@/shared/useLocale";
import { MonedaGame } from "../components/MonedaGame";
import { NoGame } from "../components/NoGame";
import { RuletaGame } from "../components/RuletaGame";
import { SkillGame } from "../components/SkillGame";
import { computeLeaderboard, GAMES, playsRound, roundDifficulty } from "../domain/games";
import { MINIGAMES_UI } from "../domain/uiCopy";
import { useDemoGames } from "../hooks/useDemoGames";
import { markRoundSeen, useRound } from "../hooks/useRound";

export function Reflejos({ billId, uid }: { billId: string; uid: string }) {
  const locale = useLocale();
  const { data, error, reload } = useTable(billId);
  const me = data?.members.find((m) => m.user_id === uid);
  if (!data && error) return <LoadError what={SHARED_COPY[locale].billWhat} onRetry={() => void reload()} />;
  if (!data || !me) return <ScreenSkeleton variant="lobby" label={MINIGAMES_UI[locale].loading} />;
  return (
    <Game
      billId={billId}
      uid={uid}
      name={me.name}
      joinedAt={me.joined_at}
      members={data.members}
      isHost={data.bill.host_id === uid}
      isDemo={Boolean(data.bill.is_demo && data.bill.status === "open")}
      currency={data.bill.currency}
    />
  );
}

function Game({ billId, uid, name, joinedAt, members, isHost, isDemo, currency }: {
  billId: string; uid: string; name: string; joinedAt?: string; members: Member[]; isHost: boolean; isDemo: boolean; currency: string;
}) {
  const locale = useLocale();
  const t = MINIGAMES_UI[locale];
  const r = useRound(billId, uid, name);
  const round = r.latestRound;
  useDemoGames({
    billId,
    isHostDemo: isDemo && isHost,
    mode: "round",
    members,
    latestRound: round,
    scores: r.scores,
    reloadRounds: r.reload,
  });
  const existing = round ? r.myScore(round.id) : null;
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const currentRoundId = round?.id;
  useEffect(() => {
    if (currentRoundId) markRoundSeen(billId, currentRoundId);
    setSaving(false);
    setSaveError(null);
  }, [billId, currentRoundId]);

  if (r.loading) return <ScreenSkeleton variant="lobby" label={t.loadingGame} />;
  if (r.error && !round) return <LoadError what={t.gamesWhat} onRetry={() => void r.reload()} />;

  if (!round) {
    return (
      <NoGame
        billId={billId}
        title={t.noActiveTitle}
        action={{ label: t.goToRoom, view: "ronda" }}
        text={isHost ? t.noActiveHost : t.noActiveGuest}
      />
    );
  }
  if (!existing && !playsRound(uid, joinedAt, round)) {
    return (
      <NoGame
        billId={billId}
        title={t.alreadyStartedTitle}
        action={{ label: t.viewRanking, view: isHost ? "ranking" : "minijuegos" }}
        text={t.alreadyStartedText}
      />
    );
  }

  if (round.game === "ruleta") return <RuletaGame round={round} members={members} uid={uid} billId={billId} />;
  if (round.game === "moneda") {
    return (
      <MonedaGame
        round={round}
        members={members}
        uid={uid}
        billId={billId}
        onFlip={(c) => r.flipCoin(round.id, c)}
        onRefresh={() => { void r.reload(); }}
      />
    );
  }

  const game = round.game;
  const roundId = round.id;
  const difficulty = roundDifficulty(round);
  const board = computeLeaderboard(round, r.scores, members);
  const finished = board.done.length;
  const playerIds = new Set([...board.done, ...board.pending].map((p) => p.uid));
  const playerCount = playerIds.size;
  const stakesBadge = !GAMES[game].ranked
    ? ""
    : round.castigo_kind === "recargo"
      ? t.stakesBadgePct(round.castigo_pct)
      : round.castigo_kind === "monto" && round.castigo_amount
        ? t.stakesBadgeAmt(money(round.castigo_amount, currency))
        : "";

  async function persistScore(v: number) {
    setSaving(true);
    setSaveError(null);
    const { score, error } = await r.submitScore(roundId, v);
    setSaving(false);
    if (error || !score) setSaveError(error ?? t.saveScoreError);
  }

  return (
    <SkillGame
      mode="round"
      seed={roundId}
      game={game}
      difficulty={difficulty}
      stakesBadge={stakesBadge}
      existingScore={existing?.score_ms ?? null}
      saving={saving}
      saveError={saveError}
      onRetrySave={(v) => { void persistScore(v); }}
      onFinishScore={(v) => { void persistScore(v); }}
      finishedCount={finished}
      playerCount={playerCount}
      doneFooter={(
        <div className="stack" style={{ gap: 10 }}>
          {board.done.length > 0 && (
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              {board.done.map((p) => (
                <span key={p.uid} className={`pill num${p.uid === uid ? " me" : ""}`}>
                  {p.uid === uid ? t.you : p.name}: {p.ms} ms
                </span>
              ))}
            </div>
          )}
          <button className="btn btn-primary btn-block" onClick={() => go(`/b/${billId}/ranking`)}>
            {GAMES[game].ranked ? t.viewRanking : t.viewGroupResult}
          </button>
        </div>
      )}
      footer={(
        <div>
          <p className="mono" style={{ marginBottom: 12, fontSize: 12, fontWeight: 500, letterSpacing: ".04em" }}>
            {t.playingFooter(playerCount, finished)}
          </p>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            {members.filter((m) => playerIds.has(m.user_id)).map((m) => (
              <span key={m.user_id} className={`player${m.user_id === uid ? " me" : ""}`}>
                {m.user_id === uid ? t.you : m.name}
              </span>
            ))}
          </div>
        </div>
      )}
    />
  );
}
