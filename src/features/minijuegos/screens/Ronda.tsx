import { useEffect, useRef, useState } from "react";
import { LoadError } from "@/components/LoadError";
import { ModalSheet } from "@/components/ModalSheet";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { SheetClose } from "@/components/SheetClose";
import { TableShell, useTable, type Member } from "@/features/cuenta";
import { prefetchPagos } from "@/features/pagos";
import { money } from "@/shared/format";
import { SHARED_COPY } from "@/shared/i18n";
import { go } from "@/shared/navigation";
import { useLocale } from "@/shared/useLocale";
import { Countdown } from "../components/Countdown";
import { GameConfig, type ConfigStep } from "../components/GameConfig";
import { GameCover } from "../components/GameCover";
import { LobbyPlayers } from "../components/LobbyPlayers";
import { RecargoPicker } from "../components/RecargoPicker";
import { SkillGame, type SkillGameKind } from "../components/SkillGame";
import { TargetPicker } from "../components/TargetPicker";
import { DIFFICULTY_TEXT, gameDesc, gameTitle } from "../domain/gameCopy";
import { GAMES, isChanceGame, playsRound, roundDifficulty, type GameDifficulty, type GameRound } from "../domain/games";
import { lobbyStatus } from "../domain/lobby";
import { hasPracticed, markPracticed } from "../domain/practice";
import { MINIGAMES_UI } from "../domain/uiCopy";
import { useDemoGames } from "../hooks/useDemoGames";
import { markRoundSeen, useRound } from "../hooks/useRound";

type ConfigSheet = { trigger: HTMLButtonElement; step: ConfigStep };
type PracticeRun = { seed: string; game: SkillGameKind; difficulty: GameDifficulty };

export function Ronda({ billId, uid }: { billId: string; uid: string }) {
  const locale = useLocale();
  const { data, error, reload } = useTable(billId);
  useEffect(() => { void prefetchPagos(billId); }, [billId]);
  const me = data?.members.find((m) => m.user_id === uid);
  if (!data && error) return <LoadError what={SHARED_COPY[locale].billWhat} onRetry={() => void reload()} />;
  if (!data || !me) return <ScreenSkeleton variant="lobby" label={MINIGAMES_UI[locale].loading} />;
  return (
    <TableShell data={data} uid={uid} tab="juegos">
      <Lobby billId={billId} uid={uid} me={me} members={data.members} hostId={data.bill.host_id}
        currency={data.bill.currency} isDemo={Boolean(data.bill.is_demo && data.bill.status === "open")} reloadTable={reload} />
    </TableShell>
  );
}

function Lobby({ billId, uid, me, members, hostId, currency, isDemo, reloadTable }: {
  billId: string; uid: string; me: Member; members: Member[]; hostId: string; currency: string; isDemo: boolean;
  reloadTable: () => Promise<void>;
}) {
  const locale = useLocale();
  const t = MINIGAMES_UI[locale];
  const r = useRound(billId, uid, me.name);
  const isHost = hostId === uid;
  useDemoGames({
    billId, isHostDemo: isDemo && isHost, mode: "lobby", members, players: r.players,
    readyKey: r.readyKey, draft: r.castigo, latestRound: r.latestRound, scores: r.scores,
    reloadTable, reloadRounds: r.reload, refreshLobby: r.refreshLobby,
  });
  const [starting, setStarting] = useState(false);
  const startingRef = useRef(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [configSheet, setConfigSheet] = useState<ConfigSheet | null>(null);
  const [sheetStep, setSheetStep] = useState<ConfigStep>("game");
  const [launching, setLaunching] = useState<GameRound | null>(null);
  const [practice, setPractice] = useState<PracticeRun | null>(null);
  const [practiceTick, setPracticeTick] = useState(0);

  const { setReady } = r;
  useEffect(() => { if (isHost) setReady(true); }, [isHost, setReady]);

  const knownRoundId = useRef<string | null | undefined>(undefined);
  const latest = r.latestRound;
  useEffect(() => {
    if (r.loading) return;
    const id = latest?.id ?? null;
    if (knownRoundId.current === undefined) { knownRoundId.current = id; return; }
    if (id === knownRoundId.current) return;
    knownRoundId.current = id;
    if (latest && playsRound(uid, me.joined_at, latest)) {
      setConfigSheet(null);
      setPractice(null);
      setLaunching(latest);
    }
  }, [r.loading, latest, uid, me.joined_at]);

  if (r.loading) return <ScreenSkeleton variant="lobby" label={t.loadingRoom} />;
  if (r.error && !r.rounds.length) return <LoadError what={t.gamesWhat} onRetry={() => void r.reload()} />;

  const game = GAMES[r.game];
  const currentTitle = gameTitle(r.game, locale);
  const chance = isChanceGame(r.game);
  const difficulty = r.difficulty;
  const diffLabel = DIFFICULTY_TEXT[locale][difficulty];
  const lobby = lobbyStatus(members, r.players, hostId, r.readyKey, r.lobbyLoaded);
  const inRoom = lobby.rows.filter((row) => row.state !== "away").map(({ uid: id, name }) => ({ uid: id, name }));
  const monedaTarget = inRoom.some((p) => p.uid === r.castigo.target) ? (r.castigo.target ?? hostId) : hostId;
  const hostName = members.find((m) => m.user_id === hostId)?.name ?? t.hostFallback;
  const targetPlayer = inRoom.find((p) => p.uid === monedaTarget);
  const targetIsMe = targetPlayer?.uid === uid;
  const targetLabel = targetPlayer ? (targetIsMe ? t.you : targetPlayer.name) : hostName;
  const needsTwo = chance && lobby.total < 2;
  const invalidFixed = game.ranked && r.castigo.kind === "monto" && (!r.castigo.amount || r.castigo.amount < 1);
  const practiced = practiceTick >= 0 && !chance && hasPracticed(billId, r.readyKey, r.game, difficulty);

  const stakes = r.game === "ruleta"
    ? t.stakesOneFree
    : r.game === "moneda"
      ? (targetIsMe ? t.stakesCoinYou : t.stakesCoinOther(targetLabel))
      : game.ranked && r.castigo.kind === "recargo"
        ? t.stakesPctLast(r.castigo.pct)
        : game.ranked && r.castigo.kind === "monto" && r.castigo.amount
          ? t.stakesAmtLast(money(r.castigo.amount, currency))
          : t.stakesNone;

  const recargoDisabledLabel = r.game === "ruleta"
    ? t.stakesOneFree
    : r.game === "moneda"
      ? t.stakesCoinDisabled
      : undefined;

  const isPendingRound = latest && !launching && playsRound(uid, me.joined_at, latest)
    && (latest.game === "moneda" ? !latest.coin_result : !isChanceGame(latest.game) && !r.myScore(latest.id));
  const pending = isPendingRound ? latest : null;
  const enter = (round: GameRound) => { markRoundSeen(billId, round.id); go(`/b/${billId}/reflejos`); };

  function openConfig(trigger: HTMLButtonElement, step: ConfigStep = "game") {
    const startStep = chance ? "game" : step;
    setSheetStep(startStep);
    setConfigSheet({ trigger, step: startStep });
  }

  function startPractice() {
    if (isChanceGame(r.game) || practiced || launching) return;
    markPracticed(billId, r.readyKey, r.game, difficulty);
    setPracticeTick((n) => n + 1);
    setPractice({ seed: `practica:${billId}:${r.readyKey}:${r.game}:${difficulty}:${Date.now()}`, game: r.game, difficulty });
  }

  async function handleStart() {
    if (startingRef.current || !lobby.allReady || needsTwo || invalidFixed) return;
    startingRef.current = true;
    setStarting(true);
    setStartError(null);
    try {
      // La sala pudo cambiar desde el último sondeo: confirma una foto fresca antes de partir.
      const freshPlayers = await r.syncLobby();
      if (!freshPlayers) return setStartError(t.lobbyCheckError);
      if (!lobbyStatus(members, freshPlayers, hostId, r.readyKey).allReady || (chance && freshPlayers.length < 2)) return;
      const { round, error } = await r.start(r.game === "moneda" ? { target: monedaTarget } : {});
      if (error || !round) setStartError(error ?? t.startError);
    } finally {
      startingRef.current = false;
      setStarting(false);
    }
  }

  return (
    <main className="app">
      <div style={{ marginTop: 4 }}>
        <div className="topbar" style={{ minHeight: 36, marginBottom: 8 }}>
          <span className="pill pill-indigo">{t.waitingRoom}</span>
          {r.rounds.length > 0 && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => go(`/b/${billId}/${isHost ? "ranking" : "minijuegos"}`)}>
              {t.rankingBtn(r.rounds.length)}
            </button>
          )}
        </div>
        <h1 className="h-screen">{t.lobbyHeading}</h1>
        <p className="lede" style={{ marginTop: 10, fontSize: 15 }}>{t.lobbyLede}</p>
      </div>

      <section className="panel lobby-banner" aria-label={t.selectedGameAria}>
        <div className="lobby-banner-top">
          <span className="lobby-cover"><GameCover game={r.game} /></span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p className="eyebrow">{chance ? t.braveSection : t.selectedGameEyebrow}{!isHost && t.chosenByHost}</p>
            <h2>{currentTitle}</h2>
          </div>
          {isHost && <button type="button" className="lobby-change" onClick={(e) => openConfig(e.currentTarget, "game")}>{t.changeBtn}</button>}
        </div>
        <p className="lobby-banner-desc">{gameDesc(r.game, difficulty, locale)}</p>
        <div className="lobby-banner-meta">
          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
            {!chance && (
              <span className={`pill ${difficulty === "dificil" ? "pill-brasa" : "lobby-stakes"}`}>
                {t.levelBadge(diffLabel)}
              </span>
            )}
            {!isHost && <span className="pill lobby-stakes">{stakes}</span>}
          </div>
          <span className={lobby.allReady ? "all-ready" : undefined} aria-live="polite">
            {!r.lobbyLoaded ? t.loadingRoom : lobby.allReady ? t.allReady : t.readyProgress(lobby.readyCount, lobby.total)}
          </span>
        </div>
        <div className="lobby-progress" role="progressbar" aria-label={t.readyBarAria} aria-valuemin={0} aria-valuemax={lobby.total} aria-valuenow={r.lobbyLoaded ? lobby.readyCount : 0}>
          <div style={{ width: `${r.lobbyLoaded && lobby.total ? Math.round((lobby.readyCount / lobby.total) * 100) : 0}%` }} />
        </div>
      </section>

      {isHost && !launching && r.game === "moneda" && (
        <TargetPicker players={inRoom} value={monedaTarget} uid={uid} onChange={(target) => r.setCastigo({ target })} />
      )}

      {isHost && !launching && (
        <div className={`lobby-controls${chance ? " single" : ""}`}>
          {!chance && (
            <button
              type="button"
              className="lobby-recargo lobby-level"
              onClick={(e) => openConfig(e.currentTarget, "difficulty")}
            >
              <span>{t.levelBtn}</span>
              <span className={`v${difficulty === "dificil" ? " hard" : ""}`}>
                {diffLabel}
              </span>
            </button>
          )}
          <RecargoPicker value={r.castigo} applies={game.ranked} disabledLabel={recargoDisabledLabel} currency={currency} onChange={r.setCastigo} />
        </div>
      )}

      {r.lobbyLoaded && <LobbyPlayers rows={lobby.rows} readyCount={lobby.readyCount} total={lobby.total} uid={uid} />}

      {(startError || r.error) && <div className="error" role="alert">{startError ?? r.error}</div>}

      {isHost ? (
        <button
          className="btn btn-primary btn-block lobby-cta"
          disabled={!lobby.allReady || needsTwo || invalidFixed || starting || !!launching}
          onClick={() => { void handleStart(); }}
        >
          {starting ? <><span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> {t.starting}</>
            : !r.lobbyLoaded ? t.loadingRoom
            : needsTwo ? t.needTwoPlayers
            : invalidFixed ? t.enterFixedAmount
            : lobby.allReady ? t.startGame(currentTitle)
            : t.waitingFor(lobby.waiting.join(", "), lobby.readyCount, lobby.total)}
        </button>
      ) : (
        <button className={`btn btn-block lobby-cta ${r.ready ? "btn-ink" : "btn-primary"}`} aria-pressed={r.ready} onClick={() => r.setReady(!r.ready)}>
          {r.ready ? t.readyCancel : t.imReady}
        </button>
      )}

      <div className="stack" style={{ gap: 8 }}>
        {!chance && !launching && (
          <button
            type="button"
            className="btn btn-ghost btn-md btn-block"
            disabled={practiced}
            onClick={startPractice}
          >
            {practiced ? t.practiceUsed : t.practiceBtn(currentTitle, diffLabel)}
          </button>
        )}
        {isHost ? (
          <button type="button" className="btn btn-ghost btn-md btn-block" onClick={(e) => openConfig(e.currentTarget, "game")}>{t.changeGameBtn}</button>
        ) : (
          <p className="muted" style={{ textAlign: "center", fontSize: 13 }}>
            {lobby.allReady ? t.guestWaitHost(hostName) : t.guestWaitOthers(hostName)}
          </p>
        )}
        {pending && (
          <button className="btn btn-ghost btn-md btn-block" onClick={() => enter(pending)}>
            {pending.game === "moneda" ? t.enterCoinFlip : t.enterActiveRound(gameTitle(pending.game, locale))}
          </button>
        )}
      </div>

      {configSheet && (
        <ModalSheet labelledBy="config-title" trigger={configSheet.trigger} onDismiss={() => setConfigSheet(null)}>
          <div className="sheet lobby-sheet">
            <div className="sheet-head">
              <h2 id="config-title" style={{ fontSize: 20 }}>
                {sheetStep === "difficulty" && !chance ? t.chooseDifficulty : t.chooseGame}
              </h2>
              <SheetClose onClick={() => setConfigSheet(null)} />
            </div>
            <GameConfig
              game={r.game}
              difficulty={difficulty}
              initialStep={configSheet.step}
              onChangeGame={(g) => r.setCastigo({ game: g })}
              onChangeDifficulty={(d) => r.setCastigo({ difficulty: d })}
              onStepChange={setSheetStep}
              onDone={() => setConfigSheet(null)}
            />
          </div>
        </ModalSheet>
      )}

      {practice && (
        <SkillGame
          mode="practice"
          seed={practice.seed}
          game={practice.game}
          difficulty={practice.difficulty}
          onFinishScore={() => { /* Práctica: no guarda puntaje */ }}
          onExitPractice={() => setPractice(null)}
          doneFooter={(
            <button type="button" className="btn btn-primary btn-block" onClick={() => setPractice(null)}>
              {t.backTolobby}
            </button>
          )}
          footer={(
            <p className="mono" style={{ fontSize: 12, fontWeight: 500, letterSpacing: ".04em" }}>
              {t.practiceFooter}
            </p>
          )}
        />
      )}

      {launching && (
        <Countdown
          game={launching.game}
          difficulty={roundDifficulty(launching)}
          title={t.countdownTitle(gameTitle(launching.game, locale))}
          onDone={() => enter(launching)}
        />
      )}
    </main>
  );
}
