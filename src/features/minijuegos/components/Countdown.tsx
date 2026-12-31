import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/shared/useLocale";
import { DIFFICULTY_TEXT } from "../domain/gameCopy";
import { isChanceGame, type GameDifficulty, type GameKind } from "../domain/games";
import { MINIGAMES_UI } from "../domain/uiCopy";
import { GameArt, gameColors } from "./GameCover";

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
  const locale = useLocale();
  const t = MINIGAMES_UI[locale];
  const steps = t.countdownSteps;
  const [step, setStep] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const timer = window.setInterval(() => setStep((s) => s + 1), STEP_MS);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => { if (step >= steps.length) done.current(); }, [step, steps.length]);

  return (
    <div className="countdown" role="status" aria-live="assertive" style={gameColors(game)}>
      <GameArt game={game} />
      <p className="eyebrow">
        {title}{!isChanceGame(game) ? ` · ${DIFFICULTY_TEXT[locale][difficulty]}` : ""}
      </p>
      <p className="countdown-num num">{steps[Math.min(step, steps.length - 1)]}</p>
      <p>{t.countdownSub}</p>
    </div>
  );
}
