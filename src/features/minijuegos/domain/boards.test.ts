import { describe, expect, it } from "vitest";
import {
  boardConfig,
  boardRng,
  boardScore,
  COLORES_HARD_SWITCH_STEP,
  INKS,
  inkWords,
  isBoardGame,
  MEMORIA_PEEK_MS,
  memoryCards,
  oddBoards,
  orderBoard,
  orderExpected,
  PUNTERIA_HARD_TIMEOUT_MS,
  SYMBOLS,
  targets,
} from "./boards";
import { GAME_KINDS, plausible, scoreRange, type GameDifficulty } from "./games";

const runs = Array.from({ length: 40 }, (_, i) => i);
const DIFFICULTIES: GameDifficulty[] = ["normal", "dificil"];

function hexLuminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const parts = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];
}

function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [hexLuminance(a), hexLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("boardScore", () => {
  it("averages the time per step and adds misses including Memoria in Normal and Dificil", () => {
    expect(boardScore("punteria", 6000, 0, "normal")).toBe(600);
    expect(boardScore("punteria", 6000, 2, "normal")).toBe(660);
    expect(boardScore("memoria", 24000, 0, "normal")).toBe(2000);
    expect(boardScore("memoria", 24000, 6, "normal")).toBe(2250);
    expect(boardScore("memoria", 32000, 8, "dificil")).toBe(2250);
    expect(boardScore("orden", 16000, 2, "dificil")).toBe(1063);
  });

  it("keeps a very slow finish at the difficulty limit so it still counts", () => {
    for (const difficulty of DIFFICULTIES) {
      for (const game of GAME_KINDS.filter(isBoardGame)) {
        const score = boardScore(game, 10 * 60_000, 30, difficulty);
        expect(score).toBe(scoreRange(game, difficulty).max);
        expect(plausible(game, score, difficulty)).toBe(true);
      }
    }
  });
});

describe("deterministic seeded boards", () => {
  it("generates identical boards for every board game with the same round seed", () => {
    for (const difficulty of DIFFICULTIES) {
      expect(orderBoard(boardRng("r-42", "orden", difficulty), difficulty))
        .toEqual(orderBoard(boardRng("r-42", "orden", difficulty), difficulty));
      expect(targets(boardRng("r-42", "punteria", difficulty), difficulty))
        .toEqual(targets(boardRng("r-42", "punteria", difficulty), difficulty));
      expect(inkWords(boardRng("r-42", "colores", difficulty), difficulty))
        .toEqual(inkWords(boardRng("r-42", "colores", difficulty), difficulty));
      expect(memoryCards(boardRng("r-42", "memoria", difficulty), difficulty))
        .toEqual(memoryCards(boardRng("r-42", "memoria", difficulty), difficulty));
      expect(oddBoards(boardRng("r-42", "distinto", difficulty), difficulty))
        .toEqual(oddBoards(boardRng("r-42", "distinto", difficulty), difficulty));

      expect(memoryCards(boardRng("r-42", "memoria", difficulty), difficulty))
        .not.toEqual(memoryCards(boardRng("r-99", "memoria", difficulty), difficulty));
    }
  });
});

describe("boards rules (Normal and Dificil)", () => {
  it("only the board games have a board", () => {
    expect(GAME_KINDS.filter((g) => !isBoardGame(g))).toEqual(["reflejos", "pulso", "latido", "ruleta", "moneda"]);
  });

  it("Orden uses 1..12 ascending in Normal and 1..16 descending in Dificil", () => {
    for (const i of runs) {
      expect(orderBoard(boardRng(`o-${i}`, "orden", "normal"), "normal").sort((a, b) => a - b))
        .toEqual(Array.from({ length: 12 }, (_n, k) => k + 1));
      expect(orderBoard(boardRng(`o-${i}`, "orden", "dificil"), "dificil").sort((a, b) => a - b))
        .toEqual(Array.from({ length: 16 }, (_n, k) => k + 1));
    }
    expect(orderExpected(0, "normal")).toBe(1);
    expect(orderExpected(11, "normal")).toBe(12);
    expect(orderExpected(0, "dificil")).toBe(16);
    expect(orderExpected(15, "dificil")).toBe(1);
  });

  it("Punteria stays inside area, never repeats previous spot, and moves last 3 in Dificil", () => {
    expect(PUNTERIA_HARD_TIMEOUT_MS).toBe(1200);
    for (const i of runs) {
      const normal = targets(boardRng(`p-${i}`, "punteria", "normal"), "normal");
      expect(normal).toHaveLength(10);
      expect(normal.every((t) => !t.moving)).toBe(true);

      const hard = targets(boardRng(`p-${i}`, "punteria", "dificil"), "dificil");
      expect(hard).toHaveLength(10);
      hard.forEach((t, idx) => {
        expect(Math.min(t.x, t.y)).toBeGreaterThanOrEqual(12);
        expect(Math.max(t.x, t.y)).toBeLessThanOrEqual(88);
        expect(t.moving).toBe(idx >= 7);
        if (idx) expect({ x: t.x, y: t.y }).not.toEqual({ x: hard[idx - 1].x, y: hard[idx - 1].y });
      });
    }
  });

  it("Colores uses 8 words in Normal and 12 in Dificil switching rule at midpoint, with colorblind-safe inks", () => {
    expect(INKS.some((c) => c.id === ("verde" as string))).toBe(false);
    for (const ink of INKS) {
      expect(contrastRatio(ink.hex, "#16161a")).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(ink.hex, "#0a0a0b")).toBeGreaterThanOrEqual(4.5);
    }

    for (const i of runs) {
      const normal = inkWords(boardRng(`c-${i}`, "colores", "normal"), "normal");
      expect(normal).toHaveLength(8);
      expect(normal.every((w) => w.rule === "ink")).toBe(true);

      const hard = inkWords(boardRng(`c-${i}`, "colores", "dificil"), "dificil");
      expect(hard).toHaveLength(12);
      hard.forEach((w, idx) => {
        expect(w.wordId).not.toBe(w.ink);
        expect(w.rule).toBe(idx < COLORES_HARD_SWITCH_STEP ? "ink" : "word");
        if (idx) expect(w.ink).not.toBe(hard[idx - 1].ink);
      });
    }
  });

  it("Memoria deals 6 pairs in Normal (650 ms peek) and 8 pairs in Dificil (400 ms peek), both penalizing misses", () => {
    expect(boardConfig("memoria", "normal")).toEqual({ steps: 12, missMs: 500 });
    expect(boardConfig("memoria", "dificil")).toEqual({ steps: 16, missMs: 500 });
    expect(MEMORIA_PEEK_MS).toEqual({ normal: 650, dificil: 400 });

    const normal = memoryCards(boardRng("m-1", "memoria", "normal"), "normal");
    expect(new Set(normal.map((c) => c.id)).size).toBe(12);
    for (const s of SYMBOLS.slice(0, 6)) expect(normal.filter((c) => c.symbol === s)).toHaveLength(2);

    const hard = memoryCards(boardRng("m-1", "memoria", "dificil"), "dificil");
    expect(new Set(hard.map((c) => c.id)).size).toBe(16);
    for (const s of SYMBOLS) expect(hard.filter((c) => c.symbol === s)).toHaveLength(2);
  });

  it("El distinto uses 6 boards up to 5x5 in Normal and 8 boards up to 6x6 with delta 4 in Dificil", () => {
    for (const i of runs) {
      const normal = oddBoards(boardRng(`d-${i}`, "distinto", "normal"), "normal");
      expect(normal).toHaveLength(6);
      expect(normal[normal.length - 1]).toMatchObject({ size: 5, delta: 7 });

      const hard = oddBoards(boardRng(`d-${i}`, "distinto", "dificil"), "dificil");
      expect(hard).toHaveLength(8);
      expect(hard[hard.length - 1]).toMatchObject({ size: 6, delta: 4 });
      for (const b of hard) {
        expect(b.odd).toBeLessThan(b.size ** 2);
        expect(b.other).not.toBe(b.base);
      }
    }
  });
});
