import { useEffect, useRef, useState } from "react";
import type { Member } from "@/features/cuenta";
import { Mark } from "@/components/Logo";
import { go } from "@/shared/navigation";
import { coinWon, playsRound, type CoinSide, type GameRound } from "../domain/games";
import { gameColors } from "./GameCover";

const FLIP_MS = 1600;
const SIDE_LABEL: Record<CoinSide, string> = { cara: "Cara", sello: "Sello" };

/** Pantalla de juego de Cara o sello: elige el retador y toda la sala observa el lanzamiento en vivo. */
export function MonedaGame({ round, members, uid, billId, onFlip, onRefresh }: {
  round: GameRound;
  members: Member[];
  uid: string;
  billId: string;
  onFlip: (choice: CoinSide) => Promise<{ round: GameRound | null; error: string | null }>;
  onRefresh: () => void;
}) {
  const players = members.filter((m) => playsRound(m.user_id, m.joined_at, round));
  const challenger = players.find((m) => m.user_id === round.target_user_id);
  const isChallenger = round.target_user_id === uid;
  const challengerName = isChallenger ? "Tú" : (challenger?.name ?? "Jugador");

  const [flipping, setFlipping] = useState(false);
  const flippingRef = useRef(false);
  const [flipError, setFlipError] = useState<string | null>(null);
  const [animating, setAnimating] = useState(false);
  const [settled, setSettled] = useState(() => Boolean(round.coin_result));
  const prevResult = useRef<CoinSide | null | undefined>(round.coin_result);

  // Mientras se espera que el retador lance, refresca más seguido para quienes observan.
  useEffect(() => {
    if (round.coin_result || isChallenger) return;
    const id = window.setInterval(onRefresh, 1500);
    return () => window.clearInterval(id);
  }, [round.coin_result, isChallenger, onRefresh]);

  // Si la ronda pasa de pendiente a resuelta en vivo, anima la moneda antes de revelar el veredicto.
  useEffect(() => {
    if (!round.coin_result) {
      prevResult.current = null;
      setAnimating(false);
      setSettled(false);
      return;
    }
    if (!prevResult.current) {
      prevResult.current = round.coin_result;
      const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        setAnimating(false);
        setSettled(true);
        return;
      }
      setAnimating(true);
      setSettled(false);
      const timer = window.setTimeout(() => {
        setAnimating(false);
        setSettled(true);
      }, FLIP_MS);
      return () => window.clearTimeout(timer);
    }
    setSettled(true);
  }, [round.coin_result]);

  async function choose(choice: CoinSide) {
    if (flippingRef.current || round.coin_result) return;
    flippingRef.current = true;
    setFlipping(true);
    setFlipError(null);
    try {
      const { error } = await onFlip(choice);
      if (error) setFlipError(error);
    } finally {
      flippingRef.current = false;
      setFlipping(false);
    }
  }

  const won = coinWon(round);
  const result = round.coin_result ?? null;
  const choice = round.coin_choice ?? null;

  const title = !result
    ? (isChallenger ? "Elige tu lado" : "Observando")
    : !settled
      ? "Lanzando…"
      : won
        ? (isChallenger ? "No pagas" : `${challengerName} no paga`)
        : (isChallenger ? "Pagas doble" : `${challengerName} paga doble`);

  const sub = !result
    ? isChallenger
      ? "Si aciertas no pagas nada. Si fallas pagas el doble de tu parte."
      : `Esperando a que ${challengerName} elija cara o sello.`
    : !settled
      ? `${challengerName} eligió ${choice ? SIDE_LABEL[choice].toLowerCase() : ""}.`
      : won
        ? `Salió ${SIDE_LABEL[result].toLowerCase()} (eligió ${choice ? SIDE_LABEL[choice].toLowerCase() : ""}). Su parte se reparte en partes iguales entre los demás.`
        : `Salió ${SIDE_LABEL[result].toLowerCase()} (eligió ${choice ? SIDE_LABEL[choice].toLowerCase() : ""}). El recargo se descuenta en partes iguales entre los demás.`;

  const coinFace = animating ? "spinning" : result ?? "idle";

  return (
    <div className="game done" style={gameColors("moneda")}>
      <div className="topbar">
        <span className="brand" style={{ color: "inherit" }}><Mark /><span>Divider</span></span>
        <span className="mono" style={{ fontSize: 13, fontWeight: 500, letterSpacing: ".04em" }}>Azar · Doble o nada</span>
      </div>

      <div className="row" style={{ gap: 8, marginTop: 20 }}><span className="seg" /></div>
      <p className="mono" style={{ marginTop: 24, fontSize: 13, fontWeight: 500, letterSpacing: ".04em" }}>
        Cara o sello · Se la juega {challengerName}
      </p>

      <div className="chance-stage" aria-live="polite">
        <div className={`coin-disc ${coinFace}`} aria-hidden="true">
          <div className="coin-face coin-cara">Cara</div>
          <div className="coin-face coin-sello">Sello</div>
        </div>

        <h1 className="big chance-title">{title}</h1>
        <p className="chance-sub">{sub}</p>

        {flipError && <div className="error" role="alert" style={{ marginTop: 14, width: "100%" }}>{flipError}</div>}
      </div>

      <div className="stack" style={{ gap: 10 }}>
        {!result ? (
          isChallenger ? (
            <div className="coin-actions">
              <button type="button" className="btn btn-primary" disabled={flipping} onClick={() => { void choose("cara"); }}>
                {flipping ? "Lanzando…" : "Cara"}
              </button>
              <button type="button" className="btn btn-primary" disabled={flipping} onClick={() => { void choose("sello"); }}>
                {flipping ? "Lanzando…" : "Sello"}
              </button>
            </div>
          ) : (
            <div className="row" style={{ justifyContent: "center", gap: 8 }}>
              <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />
              <span className="mono" style={{ fontSize: 13 }}>En vivo · Esperando lanzamiento</span>
            </div>
          )
        ) : settled ? (
          <>
            <button type="button" className="btn btn-primary btn-block" onClick={() => go(`/b/${billId}/ranking`)}>
              Ver resultado
            </button>
            <button type="button" className="btn btn-ghost btn-block" onClick={() => go(`/b/${billId}/resumen`)}>
              Ver el resumen final
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
