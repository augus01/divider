import { useState } from "react";
import { boardRng, INKS, inkWords } from "@/features/minijuegos/domain/boards";
import { INK_NAME } from "@/features/minijuegos/domain/gameCopy";
import { MINIGAMES_UI } from "@/features/minijuegos/domain/uiCopy";
import { useBoard, type BoardProps } from "@/features/minijuegos/hooks/useBoard";
import { useLocale } from "@/shared/useLocale";
import { BoardFrame, onTap } from "./BoardFrame";

export function Colores(props: BoardProps) {
  const locale = useLocale();
  const t = MINIGAMES_UI[locale];
  const inkNames = INK_NAME[locale];
  const { seed, difficulty } = props;
  const board = useBoard("colores", props);
  const [words] = useState(() => inkWords(boardRng(seed, "colores", difficulty), difficulty));
  const current = words[Math.min(board.step, words.length - 1)];
  const isHard = difficulty === "dificil";
  const expected = current.rule === "word" ? current.wordId : current.ink;

  return (
    <BoardFrame progress={t.wordProgress(Math.min(board.step + 1, board.steps), board.steps)} penaltyMs={board.penaltyMs}>
      {isHard && (
        <p className={`rule-banner${current.rule === "word" ? " switched" : ""}`} role="status" aria-live="assertive">
          {current.rule === "word" ? t.ruleSwitched : t.ruleInk}
        </p>
      )}
      <p
        className="ink-word"
        data-ink={current.ink}
        data-word-id={current.wordId}
        data-rule={current.rule}
        style={{ color: current.hex }}
      >
        {inkNames[current.wordId]}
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
            {inkNames[c.id]}
          </button>
        ))}
      </div>
    </BoardFrame>
  );
}
