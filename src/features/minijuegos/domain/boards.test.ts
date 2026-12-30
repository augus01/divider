import { describe, expect, it } from "vitest";
import { BOARDS, boardScore, inkWords, isBoardGame, memoryCards, oddBoards, orderBoard, SYMBOLS, targets } from "./boards";
import { GAME_KINDS, GAMES, plausible } from "./games";

const runs = Array.from({ length: 50 }, (_, i) => i);

describe("boardScore", () => {
  it("averages the time per step and adds each miss", () => {
    expect(boardScore("punteria", 6000, 0)).toBe(600);
    expect(boardScore("punteria", 6000, 2)).toBe(660);
    expect(boardScore("memoria", 24000, 9)).toBe(2000);
  });

  it("keeps a very slow finish at the limit so it still counts", () => {
    for (const game of GAME_KINDS.filter(isBoardGame)) {
      const score = boardScore(game, 10 * 60_000, 30);
      expect(score).toBe(GAMES[game].max);
      expect(plausible(game, score)).toBe(true);
    }
  });
});

describe("boards", () => {
  it("only the board games have a board", () => {
    expect(GAME_KINDS.filter((g) => !isBoardGame(g))).toEqual(["reflejos", "pulso", "latido", "ruleta", "moneda"]);
  });

  it("orders use every number once", () => {
    for (const _ of runs) expect(orderBoard().sort((a, b) => a - b)).toEqual(Array.from({ length: 12 }, (_n, i) => i + 1));
  });

  it("targets stay inside the area and never repeat the previous spot", () => {
    for (const _ of runs) {
      const list = targets();
      expect(list).toHaveLength(BOARDS.punteria.steps);
      list.forEach((t, i) => {
        expect(Math.min(t.x, t.y)).toBeGreaterThanOrEqual(12);
        expect(Math.max(t.x, t.y)).toBeLessThanOrEqual(88);
        if (i) expect(t).not.toEqual(list[i - 1]);
      });
    }
  });

  it("the ink never matches the word nor the previous ink", () => {
    for (const _ of runs) {
      const words = inkWords();
      expect(words).toHaveLength(BOARDS.colores.steps);
      words.forEach((w, i) => {
        expect(w.word.toLowerCase()).not.toBe(w.ink);
        if (i) expect(w.ink).not.toBe(words[i - 1].ink);
      });
    }
  });

  it("deals two cards of each symbol", () => {
    const cards = memoryCards();
    expect(new Set(cards.map((c) => c.id)).size).toBe(BOARDS.memoria.steps);
    for (const s of SYMBOLS) expect(cards.filter((c) => c.symbol === s)).toHaveLength(2);
  });

  it("hides one different tile inside each board", () => {
    for (const _ of runs) {
      const boards = oddBoards();
      expect(boards).toHaveLength(BOARDS.distinto.steps);
      for (const b of boards) {
        expect(b.odd).toBeLessThan(b.size ** 2);
        expect(b.other).not.toBe(b.base);
      }
    }
  });
});
