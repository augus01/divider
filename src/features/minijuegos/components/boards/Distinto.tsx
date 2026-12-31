import { useState } from "react";
import { boardRng, oddBoards } from "@/features/minijuegos/domain/boards";
import { MINIGAMES_UI } from "@/features/minijuegos/domain/uiCopy";
import { useBoard, type BoardProps } from "@/features/minijuegos/hooks/useBoard";
import { useLocale } from "@/shared/useLocale";
import { BoardFrame, onTap } from "./BoardFrame";

export function Distinto(props: BoardProps) {
  const t = MINIGAMES_UI[useLocale()];
  const { seed, difficulty } = props;
  const board = useBoard("distinto", props);
  const [levels] = useState(() => oddBoards(boardRng(seed, "distinto", difficulty), difficulty));
  const { size, odd, base, other } = levels[Math.min(board.step, levels.length - 1)];
  const tiles = Array.from({ length: size * size }, (_, i) => i);

  return (
    <BoardFrame progress={t.gridProgress(Math.min(board.step + 1, board.steps), board.steps)} penaltyMs={board.penaltyMs}>
      <div
        className="board-grid square"
        style={{ gridTemplateColumns: `repeat(${size}, 1fr)`, gap: size >= 6 ? 6 : 10 }}
      >
        {tiles.map((i) => (
          <button
            key={`${board.step}-${i}`}
            type="button"
            className="board-tile"
            aria-label={t.tileAria(i + 1)}
            style={{ background: i === odd ? other : base }}
            {...onTap(() => (i === odd ? board.advance() : board.miss()))}
          />
        ))}
      </div>
    </BoardFrame>
  );
}
