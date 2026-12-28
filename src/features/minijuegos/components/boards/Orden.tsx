import { useState } from "react";
import { orderBoard } from "@/features/minijuegos/domain/boards";
import { useBoard, type BoardProps } from "@/features/minijuegos/hooks/useBoard";
import { BoardFrame, onTap } from "./BoardFrame";

export function Orden(props: BoardProps) {
  const board = useBoard("orden", props);
  const [numbers] = useState(() => orderBoard());
  const next = board.step + 1;
  return (
    <BoardFrame progress={`Toca el ${Math.min(next, board.steps)}`} penaltyMs={board.penaltyMs}>
      <div className="board-grid" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
        {numbers.map((n) => (
          <button key={n} type="button" className={`board-tile order-tile num${n < next ? " used" : ""}`} disabled={n < next}
            {...onTap(() => (n === next ? board.advance() : board.miss()))}>{n}</button>
        ))}
      </div>
    </BoardFrame>
  );
}
