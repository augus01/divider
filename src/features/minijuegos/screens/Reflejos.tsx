import { useEffect, useRef, useState } from "react";
import { useTable, type Member } from "@/features/cuenta";
import { computeLeaderboard, GAMES, plausible, playsRound, type GameKind } from "../domain/games";
import { isBoardGame } from "../domain/boards";
import { BEATS, INSTRUCTIONS, phaseTitle, type Phase } from "../domain/gameCopy";
import { GameArt, gameColors } from "../components/GameCover";
import { MonedaGame } from "../components/MonedaGame";
import { RuletaGame } from "../components/RuletaGame";
import { Board } from "../components/boards/Board";
import { markRoundSeen, useRound } from "../hooks/useRound";
import { money } from "@/shared/format";
import { go } from "@/shared/navigation";
import { Brand, Mark } from "@/components/Logo";
import { LoadError } from "@/components/LoadError";
import { LogoLoader } from "@/components/LogoLoader";

const PULSO_MS = 5000;
const BEAT_MS = 600;

export function Reflejos({ billId, uid }: { billId: string; uid: string }) {
  const { data, error, reload } = useTable(billId);
  const me = data?.members.find((m) => m.user_id === uid);
  if (!data && error) return <LoadError what="la salida" onRetry={() => void reload()} />;
  if (!data || !me) return <LogoLoader label="Cargando…" />;
  return <Game billId={billId} uid={uid} name={me.name} joinedAt={me.joined_at} members={data.members} isHost={data.bill.host_id === uid} currency={data.bill.currency} />;
}

function NoGame({ billId, title, text, action }: { billId: string; title: string; text: string; action: { label: string; view: string } }) {
  return (
    <main className="app">
      <header className="topbar"><Brand /></header>
      <div style={{ marginTop: 12 }}>
        <h1 className="h-screen">{title}</h1>
        <p className="lede" style={{ marginTop: 10 }}>{text}</p>
      </div>
      <div className="stack" style={{ marginTop: "auto" }}>
        <button className="btn btn-primary btn-block" onClick={() => go(`/b/${billId}/${action.view}`)}>{action.label}</button>
        <button className="btn btn-ghost btn-block" onClick={() => go(`/b/${billId}`)}>Volver a la salida</button>
      </div>
    </main>
  );
}

function Game({ billId, uid, name, joinedAt, members, isHost, currency }: {
  billId: string; uid: string; name: string; joinedAt?: string; members: Member[]; isHost: boolean; currency: string;
}) {
  const r = useRound(billId, uid, name);
  const round = r.latestRound;
  const existing = round ? r.myScore(round.id) : null;

  const [phase, setPhase] = useState<Phase>(existing ? "done" : "ready");
  const [ms, setMs] = useState<number | null>(existing ? existing.score_ms : null);
  const [stoppedSec, setStoppedSec] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [beat, setBeat] = useState(0);
  const [tapCount, setTapCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const startAt = useRef(0);
  const taps = useRef<number[]>([]);
  const timer = useRef<number | undefined>(undefined);
  const raf = useRef<number | undefined>(undefined);
  const activeRoundId = useRef<string | null>(null);

  const clearTimers = () => {
    window.clearTimeout(timer.current);
    window.clearInterval(timer.current);
    if (raf.current != null) cancelAnimationFrame(raf.current);
  };

  useEffect(() => clearTimers, []);

  // Sincroniza estado local si cambia la ronda activa o si llega el puntaje ya guardado.
  useEffect(() => {
    if (!round) return;
    markRoundSeen(billId, round.id);
    if (activeRoundId.current !== round.id) {
      activeRoundId.current = round.id;
      clearTimers();
      taps.current = [];
      setElapsed(0);
      setBeat(0);
      setTapCount(0);
      setStoppedSec(null);
      setSaveError(null);
      setSaving(false);
      if (existing) {
        setMs(existing.score_ms);
        setPhase("done");
      } else {
        setMs(null);
        setPhase("ready");
      }
    } else if (existing && phase !== "done") {
      clearTimers();
      setMs(existing.score_ms);
      setPhase("done");
    }
  }, [billId, round, existing, phase]);

  if (r.loading) return <LogoLoader label="Cargando juego…" />;

  if (!round) {
    return (
      <NoGame billId={billId} title="Sin ronda activa" action={{ label: "Ir a la sala de juegos", view: "ronda" }}
        text={isHost ? "Elige un juego en la sala y parte cuando todos estén listos." : "Entra a la sala, marca que estás listo y espera a que el anfitrión inicie."} />
    );
  }
  if (!existing && !playsRound(uid, joinedAt, round)) {
    return (
      <NoGame billId={billId} title="Esta ronda ya partió" action={{ label: "Ver ranking", view: isHost ? "ranking" : "minijuegos" }}
        text="Empezó sin ti porque no estabas en la sala. Puedes jugar la próxima." />
    );
  }

  if (round.game === "ruleta") return <RuletaGame round={round} members={members} uid={uid} billId={billId} />;
  if (round.game === "moneda") {
    return <MonedaGame round={round} members={members} uid={uid} billId={billId} onFlip={(c) => r.flipCoin(round.id, c)} onRefresh={() => { void r.reload(); }} />;
  }

  const game: GameKind = round.game;
  const roundId = round.id;

  async function persistScore(v: number) {
    setSaving(true);
    setSaveError(null);
    const { score, error } = await r.submitScore(roundId, v);
    setSaving(false);
    if (error || !score) {
      setSaveError(error ?? "No se pudo guardar tu puntaje.");
      return;
    }
    setMs(score.score_ms);
  }

  function finish(t: number, extraStoppedMs?: number) {
    clearTimers();
    const v = Math.round(t);
    if (!plausible(game, v)) { setPhase("early"); return; }
    if (extraStoppedMs != null) setStoppedSec((extraStoppedMs / 1000).toFixed(2).replace(".", ","));
    setMs(v);
    setPhase("done");
    void persistScore(v);
  }

  function scoreLatido() {
    const offs = taps.current.map((t) => {
      const rel = t - startAt.current;
      const k = Math.round(rel / BEAT_MS);
      return Math.abs(rel - k * BEAT_MS);
    });
    finish(offs.length >= 4 ? offs.reduce((a, b) => a + b, 0) / offs.length : 9999);
  }

  function arm() {
    clearTimers();
    setPhase("wait");
    setStoppedSec(null);
    setSaveError(null);
    if (game === "reflejos") {
      timer.current = window.setTimeout(() => {
        startAt.current = performance.now();
        setPhase("go");
      }, 1500 + Math.random() * 2500);
    } else if (game === "pulso") {
      setElapsed(0);
      timer.current = window.setTimeout(() => {
        startAt.current = performance.now();
        setPhase("go");
        const tick = () => {
          setElapsed(performance.now() - startAt.current);
          raf.current = requestAnimationFrame(tick);
        };
        tick();
      }, 1200);
    } else if (isBoardGame(game)) {
      timer.current = window.setTimeout(() => setPhase("go"), 1200);
    } else {
      taps.current = [];
      setTapCount(0);
      setBeat(0);
      timer.current = window.setTimeout(() => {
        startAt.current = performance.now();
        setPhase("go");
        let n = 0;
        timer.current = window.setInterval(() => {
          n++;
          setBeat(n);
          if (n >= BEATS + 2) scoreLatido();
        }, BEAT_MS) as unknown as number;
      }, 1200);
    }
  }

  function tap() {
    if (phase === "ready" || phase === "early") return arm();
    if (game === "reflejos") {
      if (phase === "wait") { clearTimers(); setPhase("early"); return; }
      if (phase === "go") finish(performance.now() - startAt.current);
    } else if (game === "pulso") {
      if (phase === "go") {
        const stopped = performance.now() - startAt.current;
        finish(Math.abs(stopped - PULSO_MS), stopped);
      }
    } else if (phase === "go" && taps.current.length < BEATS) {
      taps.current.push(performance.now());
      const nextCount = taps.current.length;
      setTapCount(nextCount);
      if (nextCount >= BEATS) scoreLatido();
    }
  }

  const board = computeLeaderboard(round, r.scores, members);
  const finished = board.done.length;
  const playerIds = new Set([...board.done, ...board.pending].map((p) => p.uid));
  const playerCount = playerIds.size;
  const boardGame = phase === "go" && isBoardGame(game) ? game : null;
  const tappable = phase !== "done" && !boardGame;
  const cls = boardGame ? "wait playing" : phase === "go" ? "go" : phase === "done" ? "done" : "wait";
  // En los juegos de ritmo y reflejo, la partida se nota porque los colores se invierten.
  const inverted = !isBoardGame(game) && (phase === "wait" || (game === "reflejos" && (phase === "ready" || phase === "early")));
  const unit = GAMES[game].unit;
  const pulsoClock = elapsed < 1500 ? (elapsed / 1000).toFixed(2) : "?.??";
  const title = phase === "done" ? String(ms) : game === "pulso" && phase === "go" ? pulsoClock : phaseTitle(game, phase);
  const sub = phase === "done"
    ? `${unit}${stoppedSec ? ` · Paraste en ${stoppedSec} s` : ""} · Terminaron ${finished} de ${playerCount}.`
    : game === "latido" && phase === "go" ? `Toque ${Math.min(tapCount + 1, BEATS)} de ${BEATS}.` : INSTRUCTIONS[game][phase];
  const stakesBadge = !GAMES[game].ranked ? ""
    : round.castigo_kind === "recargo" ? ` · Recargo ${round.castigo_pct}%`
    : round.castigo_kind === "monto" && round.castigo_amount ? ` · Recargo ${money(round.castigo_amount, currency)}` : "";

  return (
    <div
      className={`game ${cls}${inverted ? " inverted" : ""}`}
      style={gameColors(game)}
      onPointerDown={tappable ? tap : undefined}
      role={tappable ? "button" : undefined}
      tabIndex={tappable ? 0 : -1}
      aria-label={tappable ? "Tocar la pantalla" : undefined}
      onKeyDown={(e) => { if (tappable && (e.key === " " || e.key === "Enter")) { e.preventDefault(); tap(); } }}
    >
      <div className="topbar">
        <span className="brand" style={{ color: "inherit" }}><Mark /><span>Divider</span></span>
        <span className="mono" style={{ fontSize: 13, fontWeight: 500, letterSpacing: ".04em" }}>
          {GAMES[game].ranked ? "Cuenta para el ranking" : "Cooperativo"}
        </span>
      </div>

      {game === "latido" && phase === "go" ? (
        <div className="row" style={{ gap: 6, marginTop: 20 }} aria-hidden="true">
          {Array.from({ length: BEATS }).map((_, i) => (
            <span key={i} className="seg" style={{ opacity: i < tapCount ? 1 : 0.25 }} />
          ))}
        </div>
      ) : (
        <div className="row" style={{ gap: 8, marginTop: 20 }}><span className="seg" /></div>
      )}

      <p className="mono" style={{ marginTop: 28, fontSize: 13, fontWeight: 500, letterSpacing: ".04em" }}>
        {GAMES[game].t}{stakesBadge}
      </p>

      {boardGame ? <Board key={roundId} game={boardGame} onFinish={finish} /> : <div style={{ marginTop: "auto", marginBottom: "auto" }} aria-live="polite">
        <GameArt game={game} beat={game === "latido" && phase === "go" ? beat : undefined} />
        <h1 className="big num">{title}</h1>
        <p style={{ marginTop: 20, fontSize: 22, fontWeight: 500, lineHeight: 1.3, letterSpacing: "-.01em" }}>
          {sub}
        </p>
        {phase === "done" && saving && (
          <p className="row" style={{ marginTop: 12, fontSize: 14 }}>
            <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> Guardando puntaje…
          </p>
        )}
        {phase === "done" && saveError && (
          <div className="stack" style={{ marginTop: 16 }}>
            <div className="error" role="alert">{saveError}</div>
            {ms != null && (
              <button className="btn btn-ghost btn-md" onClick={() => { void persistScore(ms); }}>Reintentar guardar</button>
            )}
          </div>
        )}
      </div>}

      {phase === "done" ? (
        <div className="stack" style={{ gap: 10 }}>
          {board.done.length > 0 && (
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              {board.done.map((p) => (
                <span key={p.uid} className={`pill num${p.uid === uid ? " me" : ""}`}>
                  {p.uid === uid ? "Tú" : p.name}: {p.ms} ms
                </span>
              ))}
            </div>
          )}
          <button className="btn btn-primary btn-block" onClick={() => go(`/b/${billId}/ranking`)}>
            {GAMES[game].ranked ? "Ver ranking" : "Ver resultado del grupo"}
          </button>
        </div>
      ) : !boardGame && (
        <div>
          <p className="mono" style={{ marginBottom: 12, fontSize: 12, fontWeight: 500, letterSpacing: ".04em" }}>
            Jugando {playerCount} {playerCount === 1 ? "persona" : "personas"} · Terminaron {finished}
          </p>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            {members.filter((m) => playerIds.has(m.user_id)).map((m) => (
              <span key={m.user_id} className={`player${m.user_id === uid ? " me" : ""}`}>
                {m.user_id === uid ? "Tú" : m.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
