import { scoreRange, type BoardGame, type GameDifficulty, type GameKind } from "./games";
import { createRng, type Random } from "./seed";

export type BoardSpec = { steps: number; missMs: number };

/** Pasos de cada tablero y castigo por error en Normal. */
export const BOARDS: Record<BoardGame, BoardSpec> = {
  punteria: { steps: 10, missMs: 300 },
  orden: { steps: 12, missMs: 500 },
  colores: { steps: 8, missMs: 1000 },
  memoria: { steps: 12, missMs: 500 },
  distinto: { steps: 6, missMs: 1000 },
};

const HARD_BOARDS: Record<BoardGame, BoardSpec> = {
  punteria: { steps: 10, missMs: 300 },
  orden: { steps: 16, missMs: 500 },
  colores: { steps: 12, missMs: 1000 },
  memoria: { steps: 16, missMs: 500 },
  distinto: { steps: 8, missMs: 1000 },
};

export const PUNTERIA_HARD_TIMEOUT_MS = 1200;
export const PUNTERIA_MOVING_FROM_STEP = 7;
export const COLORES_HARD_SWITCH_STEP = 6;
export const MEMORIA_PEEK_MS: Record<GameDifficulty, number> = { normal: 650, dificil: 400 };

export const isBoardGame = (game: GameKind): game is BoardGame => game in BOARDS;

export const boardConfig = (game: BoardGame, difficulty: GameDifficulty = "normal"): BoardSpec =>
  difficulty === "dificil" ? HARD_BOARDS[game] : BOARDS[game];

/** Tiempo promedio por paso con los errores sumados. Quien se demora más que el tope del nivel queda en el tope. */
export function boardScore(
  game: BoardGame,
  elapsedMs: number,
  misses: number,
  difficulty: GameDifficulty = "normal",
) {
  const { steps, missMs } = boardConfig(game, difficulty);
  const { max } = scoreRange(game, difficulty);
  return Math.min(max, Math.round((elapsedMs + Math.max(0, misses) * missMs) / steps));
}

const pick = (n: number, random: Random) => Math.floor(random() * n);

export const boardRng = (seed: string, game: BoardGame, difficulty: GameDifficulty = "normal"): Random =>
  createRng(seed, `${game}:${difficulty}`);

export function shuffle<T>(list: readonly T[], random: Random = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = pick(i + 1, random);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const orderBoard = (random: Random = Math.random, difficulty: GameDifficulty = "normal") =>
  shuffle(Array.from({ length: boardConfig("orden", difficulty).steps }, (_, i) => i + 1), random);

export const orderExpected = (step: number, difficulty: GameDifficulty = "normal") => {
  const total = boardConfig("orden", difficulty).steps;
  return difficulty === "dificil" ? total - step : step + 1;
};

export type Target = {
  x: number;
  y: number;
  moving: boolean;
  /** Desplazamiento máximo en porcentaje sobre el área cuando el blanco se mueve. */
  dx: number;
  dy: number;
  /** Frecuencia angular en rad/s. */
  speed: number;
};

/** Centros de los blancos en porcentaje del área. Cada uno queda lejos del anterior; los últimos 3 se mueven en Difícil. */
export function targets(random: Random = Math.random, difficulty: GameDifficulty = "normal"): Target[] {
  const cells = Array.from({ length: 12 }, (_, i) => ({ col: i % 3, row: Math.floor(i / 3) }));
  const total = boardConfig("punteria", difficulty).steps;
  const out: Target[] = [];
  let options = cells;
  for (let i = 0; i < total; i++) {
    const { col, row } = options[pick(options.length, random)];
    const x = 16 + col * 34;
    const y = 12 + row * 25;
    const moving = difficulty === "dificil" && i >= PUNTERIA_MOVING_FROM_STEP;
    const dirX = pick(2, random) === 0 ? -1 : 1;
    const dirY = pick(2, random) === 0 ? -1 : 1;
    const maxDx = Math.min(14, x - 10, 90 - x);
    const maxDy = Math.min(12, y - 10, 90 - y);
    out.push({
      x,
      y,
      moving,
      dx: moving ? dirX * Math.max(8, maxDx) : 0,
      dy: moving ? dirY * Math.max(7, maxDy) : 0,
      speed: moving ? 3.2 + (i - PUNTERIA_MOVING_FROM_STEP) * 0.55 : 0,
    });
    options = cells.filter((c) => Math.abs(c.col - col) + Math.abs(c.row - row) >= 2);
  }
  return out;
}

/** Tintas sin verde, con alto contraste de tono y luminosidad para distinguirse también con daltonismo. */
export const INKS = [
  { id: "azul", name: "Azul", hex: "#4d8dff" },
  { id: "amarillo", name: "Amarillo", hex: "#ffd23f" },
  { id: "rojo", name: "Rojo", hex: "#ff5e3a" },
  { id: "blanco", name: "Blanco", hex: "#ffffff" },
] as const;
export type InkId = (typeof INKS)[number]["id"];
export type ColorRule = "ink" | "word";
export type InkWord = { word: string; wordId: InkId; ink: InkId; hex: string; rule: ColorRule };

/** Palabras cuya tinta nunca coincide con lo que dicen ni repite la tinta anterior. En Difícil cambia la regla a mitad. */
export function inkWords(random: Random = Math.random, difficulty: GameDifficulty = "normal"): InkWord[] {
  const total = boardConfig("colores", difficulty).steps;
  const out: InkWord[] = [];
  for (let i = 0; i < total; i++) {
    const inks = INKS.filter((c) => c.id !== out[i - 1]?.ink);
    const ink = inks[pick(inks.length, random)];
    const words = INKS.filter((c) => c.id !== ink.id);
    const chosenWord = words[pick(words.length, random)];
    const rule: ColorRule = difficulty === "dificil" && i >= COLORES_HARD_SWITCH_STEP ? "word" : "ink";
    out.push({ word: chosenWord.name, wordId: chosenWord.id, ink: ink.id, hex: ink.hex, rule });
  }
  return out;
}

export const SYMBOLS = ["círculo", "cuadrado", "triángulo", "estrella", "corazón", "luna", "rombo", "cruz"] as const;
export type CardSymbol = (typeof SYMBOLS)[number];
export type MemoryCard = { id: string; symbol: CardSymbol };

export const memoryCards = (random: Random = Math.random, difficulty: GameDifficulty = "normal"): MemoryCard[] => {
  const pairs = boardConfig("memoria", difficulty).steps / 2;
  const pool = SYMBOLS.slice(0, pairs);
  return shuffle(pool.flatMap((symbol) => [{ id: `${symbol}-a`, symbol }, { id: `${symbol}-b`, symbol }]), random);
};

export type OddBoard = { size: number; odd: number; delta: number; base: string; other: string };

const ODD_LEVELS_NORMAL = [
  { size: 2, delta: 16 }, { size: 3, delta: 13 }, { size: 3, delta: 11 },
  { size: 4, delta: 10 }, { size: 4, delta: 8 }, { size: 5, delta: 7 },
] as const;

const ODD_LEVELS_HARD = [
  { size: 3, delta: 13 }, { size: 3, delta: 11 }, { size: 4, delta: 9 }, { size: 4, delta: 8 },
  { size: 5, delta: 7 }, { size: 5, delta: 6 }, { size: 6, delta: 5 }, { size: 6, delta: 4 },
] as const;

/** Tableros violetas con un cuadro más claro que el resto (diferencia pura de luminosidad, apta para daltonismo). */
export const oddBoards = (random: Random = Math.random, difficulty: GameDifficulty = "normal"): OddBoard[] => {
  const levels = difficulty === "dificil" ? ODD_LEVELS_HARD : ODD_LEVELS_NORMAL;
  return levels.map(({ size, delta }) => {
    const hue = 245 + pick(45, random);
    return { size, odd: pick(size * size, random), delta, base: `hsl(${hue} 85% 55%)`, other: `hsl(${hue} 85% ${55 + delta}%)` };
  });
};
