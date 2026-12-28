import { useState } from "react";
import { INKS, inkWords } from "@/features/minijuegos/domain/boards";
import { useBoard, type BoardProps } from "@/features/minijuegos/hooks/useBoard";
import { BoardFrame, onTap } from "./BoardFrame";

export function Colores(props: BoardProps) {
  const board = useBoard("colores", props);
  const [words] = useState(() => inkWords());
  const current = words[Math.min(board.step, words.length - 1)];
  return (
    <BoardFrame progress={`Palabra ${Math.min(board.step + 1, board.steps)} de ${board.steps}`} penaltyMs={board.penaltyMs}>
      <p className="ink-word" data-ink={current.ink} style={{ color: current.hex }}>{current.word}</p>
      <div className="board-grid" style={{ gridTemplateColumns: "repeat(2, 1fr)", flex: "none" }}>
        {INKS.map((c) => (
          <button key={c.id} type="button" className="board-tile ink-option" style={{ background: c.hex }}
            {...onTap(() => (c.id === current.ink ? board.advance() : board.miss()))}>
            {c.name}
          </button>
        ))}
      </div>
    </BoardFrame>
  );
}
