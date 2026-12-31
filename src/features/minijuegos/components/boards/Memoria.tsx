import { useEffect, useState, type ReactNode } from "react";
import { boardRng, MEMORIA_PEEK_MS, memoryCards, type CardSymbol } from "@/features/minijuegos/domain/boards";
import { SYMBOL_NAME } from "@/features/minijuegos/domain/gameCopy";
import { MINIGAMES_UI } from "@/features/minijuegos/domain/uiCopy";
import { useBoard, type BoardProps } from "@/features/minijuegos/hooks/useBoard";
import { useLocale } from "@/shared/useLocale";
import { BoardFrame, onTap } from "./BoardFrame";

const SHAPES: Record<CardSymbol, ReactNode> = {
  "círculo": <circle cx="12" cy="12" r="9" fill="#4b4cf0" />,
  "cuadrado": <rect x="3.5" y="3.5" width="17" height="17" rx="2" fill="#ff5a1f" />,
  "triángulo": <path d="M12 3 22 20.5H2z" fill="#05764a" />,
  "estrella": <path d="m12 1.5 3.2 6.8 7.3 1-5.3 5.2 1.3 7.4L12 18.3l-6.5 3.6 1.3-7.4L1.5 9.3l7.3-1z" fill="#e0a100" />,
  "corazón": <path d="M12 21.5C3.5 15.5 1.5 11 2.8 7.3 4.3 3.2 9.7 3 12 7.3c2.3-4.3 7.7-4.1 9.2 0C22.5 11 20.5 15.5 12 21.5z" fill="#d81e5b" />,
  "luna": <path d="M20.5 15.5A9.5 9.5 0 1 1 10 2.5a8 8 0 0 0 10.5 13z" fill="#0a0a0b" />,
  "rombo": <path d="M12 2 21.5 12 12 22 2.5 12z" fill="#0284c7" />,
  "cruz": <path d="M9 2.5h6V9h6.5v6H15v6.5H9V15H2.5V9H9z" fill="#7c3aed" />,
};

export function Memoria(props: BoardProps) {
  const locale = useLocale();
  const t = MINIGAMES_UI[locale];
  const symNames = SYMBOL_NAME[locale];
  const { seed, difficulty } = props;
  const board = useBoard("memoria", props);
  const [cards] = useState(() => memoryCards(boardRng(seed, "memoria", difficulty), difficulty));
  const [open, setOpen] = useState<string[]>([]);
  const [found, setFound] = useState<CardSymbol[]>([]);
  const missed = open.length === 2;
  const peekMs = MEMORIA_PEEK_MS[difficulty];
  const isHard = difficulty === "dificil";

  useEffect(() => {
    if (!missed) return;
    const timer = window.setTimeout(() => setOpen([]), peekMs);
    return () => window.clearTimeout(timer);
  }, [missed, peekMs]);

  function flip(id: string, symbol: CardSymbol) {
    if (missed || open.includes(id)) return;
    const first = cards.find((c) => c.id === open[0]);
    if (first?.symbol === symbol) {
      setFound([...found, symbol]);
      setOpen([]);
      board.advance(2);
    } else if (first) {
      board.miss();
      setOpen([...open, id]);
    } else {
      setOpen([id]);
    }
  }

  return (
    <BoardFrame progress={t.pairsProgress(found.length, cards.length / 2)} penaltyMs={board.penaltyMs}>
      <div
        className={`board-grid${isHard ? " memory-grid-hard" : ""}`}
        style={{ gridTemplateColumns: `repeat(${isHard ? 4 : 3}, 1fr)` }}
      >
        {cards.map(({ id, symbol }, i) => {
          const matched = found.includes(symbol);
          const up = matched || open.includes(id);
          return (
            <button
              key={id}
              type="button"
              className={`board-tile memory-card${up ? " up" : ""}${matched ? " used" : ""}`}
              disabled={matched}
              aria-label={t.cardAria(i + 1, up ? symNames[symbol] : null)}
              {...onTap(() => flip(id, symbol))}
            >
              {up ? <svg viewBox="0 0 24 24" aria-hidden="true">{SHAPES[symbol]}</svg> : "?"}
            </button>
          );
        })}
      </div>
    </BoardFrame>
  );
}
