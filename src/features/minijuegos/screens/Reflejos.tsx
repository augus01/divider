import { useEffect, useState } from "react";
import { useTable, type Member } from "@/features/cuenta";
import { computeLeaderboard, GAMES, playsRound, roundDifficulty } from "../domain/games";
import { MonedaGame } from "../components/MonedaGame";
import { RuletaGame } from "../components/RuletaGame";
import { SkillGame } from "../components/SkillGame";
import { markRoundSeen, useRound } from "../hooks/useRound";
import { money } from "@/shared/format";
import { go } from "@/shared/navigation";
import { Brand } from "@/components/Logo";
import { LoadError } from "@/components/LoadError";
import { LogoLoader } from "@/components/LogoLoader";

export function Reflejos({ billId, uid }: { billId: string; uid: string }) {
  const { data, error, reload } = useTable(billId);
  const me = data?.members.find((m) => m.user_id === uid);
  if (!data && error) return <LoadError what="la salida" onRetry={() => void reload()} />;
  if (!data || !me) return <LogoLoader label="Cargando…" />;
  return (
    <Game
      billId={billId}
      uid={uid}
      name={me.name}
      joinedAt={me.joined_at}
      members={data.members}
      isHost={data.bill.host_id === uid}
      currency={data.bill.currency}
    />
  );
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
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const currentRoundId = round?.id;
  useEffect(() => {
    if (currentRoundId) markRoundSeen(billId, currentRoundId);
    setSaving(false);
    setSaveError(null);
  }, [billId, currentRoundId]);

  if (r.loading) return <LogoLoader label="Cargando juego…" />;

  if (!round) {
    return (
      <NoGame
        billId={billId}
        title="Sin ronda activa"
        action={{ label: "Ir a la sala de juegos", view: "ronda" }}
        text={isHost ? "Elige un juego en la sala y parte cuando todos estén listos." : "Entra a la sala, marca que estás listo y espera a que el anfitrión inicie."}
      />
    );
  }
  if (!existing && !playsRound(uid, joinedAt, round)) {
    return (
      <NoGame
        billId={billId}
        title="Esta ronda ya partió"
        action={{ label: "Ver ranking", view: isHost ? "ranking" : "minijuegos" }}
        text="Empezó sin ti porque no estabas en la sala. Puedes jugar la próxima."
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
      ? ` · Recargo ${round.castigo_pct}%`
      : round.castigo_kind === "monto" && round.castigo_amount
        ? ` · Recargo ${money(round.castigo_amount, currency)}`
        : "";

  async function persistScore(v: number) {
    setSaving(true);
    setSaveError(null);
    const { score, error } = await r.submitScore(roundId, v);
    setSaving(false);
    if (error || !score) setSaveError(error ?? "No se pudo guardar tu puntaje.");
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
                  {p.uid === uid ? "Tú" : p.name}: {p.ms} ms
                </span>
              ))}
            </div>
          )}
          <button className="btn btn-primary btn-block" onClick={() => go(`/b/${billId}/ranking`)}>
            {GAMES[game].ranked ? "Ver ranking" : "Ver resultado del grupo"}
          </button>
        </div>
      )}
      footer={(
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
    />
  );
}
