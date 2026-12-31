import { useEffect, useRef, useState } from "react";
import { DIFFICULTY_LABEL, isChanceGame, type GameDifficulty, type GameKind } from "../domain/games";
import { GameArt, gameColors } from "./GameCover";

const STEPS = ["3", "2", "1", "Ya"];
const STEP_MS = 700;

/** Cuenta regresiva que ven todos al partir la ronda. Avisa con `onDone` al terminar. */
export function Countdown({
  game,
  difficulty = "normal",
  title,
  onDone,
}: {
  game: GameKind;
  difficulty?: GameDifficulty;
  title: string;
  onDone: () => void;
}) {
  const [step, setStep] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const timer = window.setInterval(() => setStep((s) => s + 1), STEP_MS);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => { if (step >= STEPS.length) done.current(); }, [step]);

  return (
    <div className="countdown" role="status" aria-live="assertive" style={gameColors(game)}>
      <GameArt game={game} />
      <p className="eyebrow">
        {title}{!isChanceGame(game) ? ` · ${DIFFICULTY_LABEL[difficulty]}` : ""}
      </p>
      <p className="countdown-num num">{STEPS[Math.min(step, STEPS.length - 1)]}</p>
      <p>Preparando la partida en todos los teléfonos…</p>
    </div>
  );
}
