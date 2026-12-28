import { useEffect, useRef, useState } from "react";
import { BOARDS, boardScore } from "../domain/boards";
import type { BoardGame } from "../domain/games";

export type BoardProps = { onFinish: (ms: number) => void };

/** Reloj, avance y errores de un tablero. El reloj parte cuando el tablero aparece. */
export function useBoard(game: BoardGame, { onFinish }: BoardProps) {
  const startAt = useRef(0);
  const [step, setStep] = useState(0);
  const [misses, setMisses] = useState(0);
  useEffect(() => { startAt.current = performance.now(); }, []);
  const { steps, missMs } = BOARDS[game];
  return {
    step,
    steps,
    penaltyMs: misses * missMs,
    miss: () => setMisses(misses + 1),
    advance: (by = 1) => {
      setStep(step + by);
      if (step + by >= steps) onFinish(boardScore(game, performance.now() - startAt.current, misses));
    },
  };
}
