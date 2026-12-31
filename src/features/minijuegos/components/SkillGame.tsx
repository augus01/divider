import { useEffect, useRef, useState, type ReactNode } from "react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Mark } from "@/components/Logo";
import { setLocale } from "@/shared/locale";
import { useLocale } from "@/shared/useLocale";
import { isBoardGame } from "../domain/boards";
import { BEATS, DIFFICULTY_TEXT, gameTitle, gameUnit, instructionFor, phaseTitle, type Phase } from "../domain/gameCopy";
import { GAMES, plausible, type ChanceGame, type GameDifficulty, type GameKind } from "../domain/games";
import { formatSeconds, latidoConfig, latidoScore, pulsoConfig, REFLEJOS_PENALTY_MS, reflejosScore, reflejosTrial } from "../domain/timing";
import { MINIGAMES_UI } from "../domain/uiCopy";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { Board } from "./boards/Board";
import { DecoyArt, GameArt, gameColors } from "./GameCover";

export type SkillGameKind = Exclude<GameKind, ChanceGame>;

type Props = {
  mode: "round" | "practice";
  seed: string;
  game: SkillGameKind;
  difficulty: GameDifficulty;
  stakesBadge?: string;
  existingScore?: number | null;
  saving?: boolean;
  saveError?: string | null;
  onRetrySave?: (ms: number) => void;
  onFinishScore: (ms: number) => void;
  onExitPractice?: () => void;
  finishedCount?: number;
  playerCount?: number;
  footer?: ReactNode;
  doneFooter?: ReactNode;
};

const BEAT_SEGMENTS = Array.from({ length: BEATS }, (_, i) => i + 1);

/** Motor jugable compartido por la ronda real y el modo práctica (sin guardar puntaje en práctica). */
export function SkillGame({
  mode, seed, game, difficulty, stakesBadge = "", existingScore = null, saving = false, saveError = null,
  onRetrySave, onFinishScore, onExitPractice, finishedCount = 0, playerCount = 1, footer, doneFooter,
}: Props) {
  const locale = useLocale();
  const t = MINIGAMES_UI[locale];
  const reducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<Phase>(existingScore != null ? "done" : "ready");
  const [ms, setMs] = useState<number | null>(existingScore);
  const [stoppedSec, setStoppedSec] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [beat, setBeat] = useState(0);
  const [tapCount, setTapCount] = useState(0);
  const [falseStarts, setFalseStarts] = useState(0);
  const [faultKind, setFaultKind] = useState<"early" | "decoy" | null>(null);

  const startAt = useRef(0);
  const taps = useRef<number[]>([]);
  const falseStartsRef = useRef(0);
  const timers = useRef<number[]>([]);
  const raf = useRef<number | undefined>(undefined);
  const activeSeed = useRef(seed);

  const pulso = pulsoConfig(seed, difficulty);
  const latido = latidoConfig(difficulty);

  const clearTimers = () => {
    for (const id of timers.current) window.clearTimeout(id);
    timers.current = [];
    if (raf.current != null) { cancelAnimationFrame(raf.current); raf.current = undefined; }
  };

  const schedule = (fn: () => void, delayMs: number) => { timers.current.push(window.setTimeout(fn, delayMs)); };

  useEffect(() => clearTimers, []);

  useEffect(() => {
    if (activeSeed.current !== seed) {
      activeSeed.current = seed;
      clearTimers();
      taps.current = [];
      falseStartsRef.current = 0;
      setFalseStarts(0);
      setFaultKind(null);
      setElapsed(0);
      setBeat(0);
      setTapCount(0);
      setStoppedSec(null);
      setMs(existingScore);
      setPhase(existingScore != null ? "done" : "ready");
    } else if (existingScore != null && phase !== "done") {
      clearTimers();
      setMs(existingScore);
      setPhase("done");
    }
  }, [seed, existingScore, phase]);

  function finish(val: number, extraStoppedMs?: number) {
    clearTimers();
    const v = Math.round(val);
    if (!plausible(game, v, difficulty)) { setPhase("early"); return; }
    if (extraStoppedMs != null) {
      setStoppedSec(locale === "en" ? (extraStoppedMs / 1000).toFixed(2) : formatSeconds(extraStoppedMs));
    }
    setMs(v);
    setPhase("done");
    onFinishScore(v);
  }

  function arm() {
    clearTimers();
    setPhase("wait");
    setStoppedSec(null);
    setFaultKind(null);
    if (game === "reflejos") {
      const trial = reflejosTrial(seed, difficulty, falseStartsRef.current);
      if (trial.decoyAtMs != null) {
        schedule(() => setPhase("decoy"), trial.decoyAtMs);
        schedule(() => setPhase((prev) => (prev === "decoy" ? "wait" : prev)), trial.decoyAtMs + trial.decoyDurationMs);
      }
      schedule(() => { startAt.current = performance.now(); setPhase("go"); }, trial.waitMs);
    } else if (game === "pulso") {
      setElapsed(0);
      schedule(() => {
        startAt.current = performance.now();
        setPhase("go");
        const tick = () => { setElapsed(performance.now() - startAt.current); raf.current = requestAnimationFrame(tick); };
        tick();
      }, 1200);
    } else if (isBoardGame(game)) {
      schedule(() => setPhase("go"), 1200);
    } else {
      taps.current = [];
      setTapCount(0);
      setBeat(0);
      schedule(() => {
        startAt.current = performance.now();
        setPhase("go");
        for (let i = 1; i < latido.timesMs.length; i++) {
          schedule(() => {
            setBeat(i);
            if (i === latido.timesMs.length - 1) finish(latidoScore(taps.current, difficulty));
          }, latido.timesMs[i]);
        }
      }, 1200);
    }
  }

  function tap() {
    if (phase === "ready" || phase === "early") return arm();
    if (game === "reflejos") {
      if (phase === "wait" || phase === "decoy") {
        clearTimers();
        falseStartsRef.current += 1;
        setFalseStarts(falseStartsRef.current);
        setFaultKind(phase === "decoy" ? "decoy" : "early");
        setPhase("early");
        return;
      }
      if (phase === "go") finish(reflejosScore(performance.now() - startAt.current, falseStartsRef.current, difficulty));
    } else if (game === "pulso") {
      if (phase === "go") {
        const stopped = performance.now() - startAt.current;
        finish(Math.abs(stopped - pulso.targetMs), stopped);
      }
    } else if (phase === "go" && taps.current.length < BEATS) {
      taps.current.push(performance.now() - startAt.current);
      const nextCount = taps.current.length;
      setTapCount(nextCount);
      if (nextCount >= BEATS) finish(latidoScore(taps.current, difficulty));
    }
  }

  const boardGame = phase === "go" && isBoardGame(game) ? game : null;
  const tappable = phase !== "done" && !boardGame;
  const isDecoy = game === "reflejos" && phase === "decoy";
  const cls = boardGame ? "wait playing" : isDecoy ? "decoy" : phase === "go" ? "go" : phase === "done" ? "done" : "wait";
  const inverted = !isBoardGame(game) && !isDecoy && (phase === "wait" || (game === "reflejos" && (phase === "ready" || phase === "early")));
  const unit = gameUnit(game, locale);
  const pulsoClock = elapsed < pulso.hideAtMs ? (elapsed / 1000).toFixed(2) : "?.??";
  const hiddenPulse = game === "latido" && phase === "go" && latido.hideVisualFromBeat != null && beat >= latido.hideVisualFromBeat;
  const visualBeat = game === "latido" && phase === "go" && !hiddenPulse ? beat : undefined;
  const fasterPulse = game === "latido" && phase === "go" && latido.accelerateAtBeat != null && beat >= latido.accelerateAtBeat && !hiddenPulse;

  const title = phase === "done" ? String(ms)
    : game === "pulso" && phase === "go" ? pulsoClock
    : faultKind === "decoy" && phase === "early" ? t.decoyFaultTitle
    : phaseTitle(game, phase, locale);

  const penaltyMs = falseStarts * REFLEJOS_PENALTY_MS;
  const sub = phase === "done"
    ? `${unit}${stoppedSec ? t.stoppedAt(stoppedSec) : ""} · ${mode === "practice" ? t.donePracticeNote : t.doneFinishedNote(finishedCount, playerCount)}`
    : game === "reflejos" && phase === "early"
      ? t.faultAccumulated(faultKind === "decoy" ? t.decoyFaultPrefix : t.earlyFaultPrefix, penaltyMs)
      : game === "latido" && phase === "go"
        ? `${hiddenPulse ? t.noVisualPulse : fasterPulse ? t.fasterPulse : ""}${t.beatStep(Math.min(tapCount + 1, BEATS), BEATS)}`
        : instructionFor(game, phase, difficulty, pulso.targetMs, locale);

  return (
    <div
      className={`game ${cls}${inverted ? " inverted" : ""}${mode === "practice" ? " practice-overlay" : ""}`}
      style={gameColors(game)}
      onPointerDown={tappable ? tap : undefined}
      role={tappable ? "button" : undefined}
      tabIndex={tappable ? 0 : -1}
      aria-label={tappable ? t.tapScreenAria : undefined}
      onKeyDown={(e) => { if (tappable && (e.key === " " || e.key === "Enter")) { e.preventDefault(); tap(); } }}
    >
      <div className="topbar" onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
        <span className="brand" style={{ color: "inherit" }}><Mark /><span>Divider</span></span>
        <div className="row" style={{ gap: 8 }}>
          {mode === "practice" ? (
            <>
              <span className="pill practice-badge">{t.practiceBadge}</span>
              {onExitPractice && phase !== "done" && (
                <button type="button" className="practice-exit" onClick={() => { clearTimers(); onExitPractice(); }}>
                  {t.exitPractice}
                </button>
              )}
            </>
          ) : (
            <span className="mono" style={{ fontSize: 13, fontWeight: 500, letterSpacing: ".04em" }}>
              {GAMES[game].ranked ? t.countsForRanking : t.cooperative}
            </span>
          )}
          <LanguageToggle locale={locale} onChange={setLocale} tone={inverted || isDecoy ? "dark" : "light"} />
        </div>
      </div>

      {game === "latido" && phase === "go" ? (
        <div className="row" style={{ gap: 6, marginTop: 20 }} aria-hidden="true">
          {BEAT_SEGMENTS.map((n) => <span key={`beat-${n}`} className="seg" style={{ opacity: n <= tapCount ? 1 : 0.25 }} />)}
        </div>
      ) : (
        <div className="row" style={{ gap: 8, marginTop: 20 }}><span className="seg" /></div>
      )}

      <p className="mono" style={{ marginTop: 28, fontSize: 13, fontWeight: 500, letterSpacing: ".04em" }}>
        {gameTitle(game, locale)} · {DIFFICULTY_TEXT[locale][difficulty]}{mode === "round" ? stakesBadge : ""}
        {game === "reflejos" && penaltyMs > 0 && phase !== "done" ? ` · +${penaltyMs} ms` : ""}
      </p>

      {boardGame ? (
        <Board key={`${seed}-${difficulty}`} game={boardGame} seed={seed} difficulty={difficulty} onFinish={finish} />
      ) : (
        <div style={{ marginTop: "auto", marginBottom: "auto" }} aria-live="polite">
          {isDecoy ? <DecoyArt /> : <GameArt game={game} beat={visualBeat} reducedMotion={reducedMotion} />}
          <h1 className="big num">{title}</h1>
          <p style={{ marginTop: 20, fontSize: 22, fontWeight: 500, lineHeight: 1.3, letterSpacing: "-.01em" }}>{sub}</p>
          {phase === "done" && saving && (
            <p className="row" style={{ marginTop: 12, fontSize: 14 }}>
              <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> {t.savingScore}
            </p>
          )}
          {phase === "done" && saveError && (
            <div className="stack" style={{ marginTop: 16 }}>
              <div className="error" role="alert">{saveError}</div>
              {ms != null && onRetrySave && (
                <button type="button" className="btn btn-ghost btn-md" onClick={() => onRetrySave(ms)}>{t.retrySave}</button>
              )}
            </div>
          )}
        </div>
      )}

      {phase === "done" ? doneFooter : !boardGame && footer}
    </div>
  );
}
