import { useState } from "react";
import { targets } from "@/features/minijuegos/domain/boards";
import { useBoard, type BoardProps } from "@/features/minijuegos/hooks/useBoard";
import { BoardFrame, onTap } from "./BoardFrame";

export function Punteria(props: BoardProps) {
  const board = useBoard("punteria", props);
  const [list] = useState(() => targets());
  const target = list[Math.min(board.step, list.length - 1)];
  return (
    <BoardFrame progress={`Blanco ${Math.min(board.step + 1, board.steps)} de ${board.steps}`} penaltyMs={board.penaltyMs}>
      <div className="board-aim">
        <button type="button" className="aim-miss" tabIndex={-1} aria-label="Fuera del blanco" onPointerDown={board.miss} />
        <button key={board.step} type="button" className="aim-target" aria-label="Blanco" style={{ left: `${target.x}%`, top: `${target.y}%` }}
          {...onTap(() => board.advance())} />
      </div>
    </BoardFrame>
  );
}
