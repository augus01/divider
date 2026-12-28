import { useState } from "react";
import { oddBoards } from "@/features/minijuegos/domain/boards";
import { useBoard, type BoardProps } from "@/features/minijuegos/hooks/useBoard";
import { BoardFrame, onTap } from "./BoardFrame";

export function Distinto(props: BoardProps) {
  const board = useBoard("distinto", props);
  const [levels] = useState(() => oddBoards());
  const { size, odd, base, other } = levels[Math.min(board.step, levels.length - 1)];
  const tiles = Array.from({ length: size * size }, (_, i) => i);
  return (
    <BoardFrame progress={`Tablero ${Math.min(board.step + 1, board.steps)} de ${board.steps}`} penaltyMs={board.penaltyMs}>
      <div className="board-grid square" style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}>
        {tiles.map((i) => (
          <button key={`${board.step}-${i}`} type="button" className="board-tile" aria-label={`Cuadro ${i + 1}`}
            style={{ background: i === odd ? other : base }} {...onTap(() => (i === odd ? board.advance() : board.miss()))} />
        ))}
      </div>
    </BoardFrame>
  );
}
