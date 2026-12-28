import { GAMES, type BoardGame, type GameKind } from "./games";

type Random = () => number;

/** Pasos de cada tablero y lo que suma un error al tiempo total. */
export const BOARDS: Record<BoardGame, { steps: number; missMs: number }> = {
  punteria: { steps: 10, missMs: 300 },
  orden: { steps: 12, missMs: 500 },
  colores: { steps: 8, missMs: 1000 },
  memoria: { steps: 12, missMs: 0 },
  distinto: { steps: 6, missMs: 1000 },
};

export const isBoardGame = (game: GameKind): game is BoardGame => game in BOARDS;

/** Tiempo promedio por paso con los errores sumados. Quien se demora más que el tope queda en el tope. */
export function boardScore(game: BoardGame, elapsedMs: number, misses: number) {
  const { steps, missMs } = BOARDS[game];
  return Math.min(GAMES[game].max, Math.round((elapsedMs + misses * missMs) / steps));
}

const pick = (n: number, random: Random) => Math.floor(random() * n);

export function shuffle<T>(list: readonly T[], random: Random = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = pick(i + 1, random);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const orderBoard = (random: Random = Math.random) =>
  shuffle(Array.from({ length: BOARDS.orden.steps }, (_, i) => i + 1), random);

export type Target = { x: number; y: number };

/** Centros de los blancos en porcentaje del área. Cada uno queda lejos del anterior, para que todos cuesten parecido. */
export function targets(random: Random = Math.random): Target[] {
  const cells = Array.from({ length: 12 }, (_, i) => ({ col: i % 3, row: Math.floor(i / 3) }));
  const out: Target[] = [];
  let options = cells;
  for (let i = 0; i < BOARDS.punteria.steps; i++) {
    const { col, row } = options[pick(options.length, random)];
    out.push({ x: 16 + col * 34, y: 12 + row * 25 });
    options = cells.filter((c) => Math.abs(c.col - col) + Math.abs(c.row - row) >= 2);
  }
  return out;
}

/** Tintas que se distinguen también con daltonismo rojo-verde. */
export const INKS = [
  { id: "azul", name: "Azul", hex: "#4d8dff" },
  { id: "amarillo", name: "Amarillo", hex: "#ffd23f" },
  { id: "rojo", name: "Rojo", hex: "#f0453a" },
  { id: "blanco", name: "Blanco", hex: "#ffffff" },
] as const;
export type InkId = (typeof INKS)[number]["id"];
export type InkWord = { word: string; ink: InkId; hex: string };

/** Palabras cuya tinta nunca coincide con lo que dicen ni repite la tinta anterior. */
export function inkWords(random: Random = Math.random): InkWord[] {
  const out: InkWord[] = [];
  for (let i = 0; i < BOARDS.colores.steps; i++) {
    const inks = INKS.filter((c) => c.id !== out[i - 1]?.ink);
    const ink = inks[pick(inks.length, random)];
    const words = INKS.filter((c) => c.id !== ink.id);
    out.push({ word: words[pick(words.length, random)].name, ink: ink.id, hex: ink.hex });
  }
  return out;
}

export const SYMBOLS = ["círculo", "cuadrado", "triángulo", "estrella", "corazón", "luna"] as const;
export type CardSymbol = (typeof SYMBOLS)[number];
export type MemoryCard = { id: string; symbol: CardSymbol };

export const memoryCards = (random: Random = Math.random): MemoryCard[] =>
  shuffle(SYMBOLS.flatMap((symbol) => [{ id: `${symbol}-a`, symbol }, { id: `${symbol}-b`, symbol }]), random);

export type OddBoard = { size: number; odd: number; base: string; other: string };

const ODD_LEVELS = [
  { size: 2, delta: 16 }, { size: 3, delta: 13 }, { size: 3, delta: 11 },
  { size: 4, delta: 10 }, { size: 4, delta: 8 }, { size: 5, delta: 7 },
];

/** Tableros violetas, como la portada, con un cuadro más claro que el resto; la diferencia se achica en cada uno. */
export const oddBoards = (random: Random = Math.random): OddBoard[] =>
  ODD_LEVELS.map(({ size, delta }) => {
    const hue = 245 + pick(45, random);
    return { size, odd: pick(size * size, random), base: `hsl(${hue} 85% 55%)`, other: `hsl(${hue} 85% ${55 + delta}%)` };
  });
