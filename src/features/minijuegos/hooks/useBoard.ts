import { useCallback, useEffect, useRef, useState } from "react";
import { boardConfig, boardScore } from "../domain/boards";
import type { BoardGame, GameDifficulty } from "../domain/games";

export type BoardProps = {
  seed: string;
  difficulty: GameDifficulty;
  onFinish: (ms: number) => void;
};

/** Reloj, avance y errores de un tablero. El reloj parte cuando el tablero aparece. */
export function useBoard(game: BoardGame, { difficulty, onFinish }: BoardProps) {
  const startAt = useRef(0);
  const stepRef = useRef(0);
  const missesRef = useRef(0);
  const finishedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const [step, setStep] = useState(0);
  const [misses, setMisses] = useState(0);

  useEffect(() => { startAt.current = performance.now(); }, []);

  const { steps, missMs } = boardConfig(game, difficulty);

  const miss = useCallback(() => {
    if (finishedRef.current) return;
    missesRef.current += 1;
    setMisses(missesRef.current);
  }, []);

  const advance = useCallback((by = 1) => {
    if (finishedRef.current) return;
    const nextStep = stepRef.current + by;
    stepRef.current = nextStep;
    setStep(nextStep);
    if (nextStep >= steps) {
      finishedRef.current = true;
      onFinishRef.current(boardScore(game, performance.now() - startAt.current, missesRef.current, difficulty));
    }
  }, [difficulty, game, steps]);

  const missAndAdvance = useCallback((by = 1) => {
    if (finishedRef.current) return;
    missesRef.current += 1;
    setMisses(missesRef.current);
    const nextStep = stepRef.current + by;
    stepRef.current = nextStep;
    setStep(nextStep);
    if (nextStep >= steps) {
      finishedRef.current = true;
      onFinishRef.current(boardScore(game, performance.now() - startAt.current, missesRef.current, difficulty));
    }
  }, [difficulty, game, steps]);

  return {
    step,
    steps,
    misses,
    penaltyMs: misses * missMs,
    miss,
    advance,
    missAndAdvance,
  };
}
