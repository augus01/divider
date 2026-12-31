import { useState } from "react";
import { boardRng, orderBoard, orderExpected } from "@/features/minijuegos/domain/boards";
import { MINIGAMES_UI } from "@/features/minijuegos/domain/uiCopy";
import { useBoard, type BoardProps } from "@/features/minijuegos/hooks/useBoard";
import { useLocale } from "@/shared/useLocale";
import { BoardFrame, onTap } from "./BoardFrame";

export function Orden(props: BoardProps) {
  const t = MINIGAMES_UI[useLocale()];
  const { seed, difficulty } = props;
  const board = useBoard("orden", props);
  const [numbers] = useState(() => orderBoard(boardRng(seed, "orden", difficulty), difficulty));
  const isHard = difficulty === "dificil";
  const next = Math.max(1, Math.min(board.steps, orderExpected(board.step, difficulty)));
  const isUsed = (n: number) => (isHard ? n > next : n < next);

  return (
    <BoardFrame
      progress={t.orderProgress(next, isHard)}
      penaltyMs={board.penaltyMs}
    >
      <div
        className={`board-grid${isHard ? " order-grid-hard" : ""}`}
        style={{ gridTemplateColumns: `repeat(${isHard ? 4 : 3}, 1fr)` }}
      >
        {numbers.map((n) => {
          const used = isUsed(n);
          return (
            <button
              key={n}
              type="button"
              className={`board-tile order-tile num${used ? " used" : ""}`}
              disabled={used}
              {...onTap(() => (n === next ? board.advance() : board.miss()))}
            >
              {n}
            </button>
          );
        })}
      </div>
    </BoardFrame>
  );
}
