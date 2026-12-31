import { useState } from "react";
import { boardRng, INKS, inkWords } from "@/features/minijuegos/domain/boards";
import { useBoard, type BoardProps } from "@/features/minijuegos/hooks/useBoard";
import { BoardFrame, onTap } from "./BoardFrame";

export function Colores(props: BoardProps) {
  const { seed, difficulty } = props;
  const board = useBoard("colores", props);
  const [words] = useState(() => inkWords(boardRng(seed, "colores", difficulty), difficulty));
  const current = words[Math.min(board.step, words.length - 1)];
  const isHard = difficulty === "dificil";
  const expected = current.rule === "word" ? current.wordId : current.ink;

  return (
    <BoardFrame progress={`Palabra ${Math.min(board.step + 1, board.steps)} de ${board.steps}`} penaltyMs={board.penaltyMs}>
      {isHard && (
        <p className={`rule-banner${current.rule === "word" ? " switched" : ""}`} role="status" aria-live="assertive">
          {current.rule === "word" ? "Cambio de regla · Toca lo que dice la palabra" : "Toca el color de la tinta"}
        </p>
      )}
      <p
        className="ink-word"
        data-ink={current.ink}
        data-word-id={current.wordId}
        data-rule={current.rule}
        style={{ color: current.hex }}
      >
        {current.word}
      </p>
      <div className="board-grid" style={{ gridTemplateColumns: "repeat(2, 1fr)", flex: "none" }}>
        {INKS.map((c) => (
          <button
            key={c.id}
            type="button"
            className="board-tile ink-option"
            style={{ background: c.hex }}
            {...onTap(() => (c.id === expected ? board.advance() : board.miss()))}
          >
            {c.name}
          </button>
        ))}
      </div>
    </BoardFrame>
  );
}
