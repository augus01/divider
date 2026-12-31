import type { Locale } from "@/shared/locale";
import type { CardSymbol, InkId } from "./boards";
import type { CoinSide, GameDifficulty, GameKind } from "./games";
import { formatSeconds, LATIDO_BEATS } from "./timing";

export type Phase = "ready" | "wait" | "decoy" | "go" | "early" | "done";
export const BEATS = LATIDO_BEATS;

type Copy = Record<Exclude<Phase, "done" | "decoy">, string>;
type GameText = { t: string; d: string; hardD?: string; unit: string };

export const DIFFICULTY_TEXT: Record<Locale, Record<GameDifficulty, string>> = {
  es: { normal: "Normal", dificil: "Difícil" },
  en: { normal: "Normal", dificil: "Hard" },
};

export const COIN_SIDE_TEXT: Record<Locale, Record<CoinSide, string>> = {
  es: { cara: "Cara", sello: "Sello" },
  en: { cara: "Heads", sello: "Tails" },
};

export const INK_NAME: Record<Locale, Record<InkId, string>> = {
  es: { azul: "Azul", amarillo: "Amarillo", rojo: "Rojo", blanco: "Blanco" },
  en: { azul: "Blue", amarillo: "Yellow", rojo: "Red", blanco: "White" },
};

export const SYMBOL_NAME: Record<Locale, Record<CardSymbol, string>> = {
  es: {
    "círculo": "círculo", "cuadrado": "cuadrado", "triángulo": "triángulo", "estrella": "estrella",
    "corazón": "corazón", "luna": "luna", "rombo": "rombo", "cruz": "cruz",
  },
  en: {
    "círculo": "circle", "cuadrado": "square", "triángulo": "triangle", "estrella": "star",
    "corazón": "heart", "luna": "moon", "rombo": "diamond", "cruz": "cross",
  },
};

export const GAME_TEXT: Record<Locale, Record<GameKind, GameText>> = {
  es: {
    reflejos: {
      t: "Reflejos",
      d: "Toca lo más rápido posible cuando aparece la señal. Adelantarse suma 300 ms",
      hardD: "Espera más larga (hasta 6 s) y señales falsas que no cuentan. Cada error suma 300 ms",
      unit: "ms",
    },
    pulso: {
      t: "Pulso",
      d: "Para el reloj en los 5 segundos exactos, a ciegas",
      hardD: "Objetivo distinto en cada ronda (entre 4 y 9 s) y el reloj se oculta a los 0,5 s",
      unit: "ms de error",
    },
    latido: {
      t: "Latido grupal",
      d: "Todos tocan al ritmo. Nadie pierde ni hay recargo",
      hardD: "El ritmo acelera a mitad y el pulso visual se apaga en los últimos 3 toques. Sigue sin recargo",
      unit: "ms de desfase",
    },
    punteria: {
      t: "Puntería",
      d: "Toca los 10 blancos apenas aparecen",
      hardD: "Blancos más chicos que desaparecen en 1,2 s si no los tocas; los últimos 3 se mueven",
      unit: "ms por blanco",
    },
    orden: {
      t: "Orden",
      d: "Toca los números del 1 al 12 en orden, lo más rápido posible",
      hardD: "16 números en cuadrícula 4×4 y se tocan al revés, del 16 al 1",
      unit: "ms por número",
    },
    colores: {
      t: "Colores",
      d: "Toca el color en que está escrita la palabra, no lo que dice",
      hardD: "12 palabras y a mitad de la ronda la regla cambia a tocar lo que dice la palabra",
      unit: "ms por palabra",
    },
    memoria: {
      t: "Memoria",
      d: "Da vuelta las cartas y encuentra los 6 pares. Cada error suma 500 ms",
      hardD: "8 pares con vistazo más breve (400 ms) y 500 ms de castigo por cada error",
      unit: "ms por carta",
    },
    distinto: {
      t: "El distinto",
      d: "Encuentra el cuadro de otro tono en 6 tableros",
      hardD: "8 tableros que llegan hasta 6×6 con diferencias de tono mucho más sutiles",
      unit: "ms por tablero",
    },
    ruleta: { t: "Ruleta", d: "Gira la ruleta y una persona del grupo no paga su parte", unit: "" },
    moneda: { t: "Cara o sello", d: "Una persona se la juega: si acierta no paga, si falla paga doble", unit: "" },
  },
  en: {
    reflejos: {
      t: "Reflexes",
      d: "Tap as fast as you can when the signal appears. False starts add 300 ms",
      hardD: "Longer wait (up to 6 s) and fake signals that do not count. Each mistake adds 300 ms",
      unit: "ms",
    },
    pulso: {
      t: "Pulse",
      d: "Stop the clock at 5.00 seconds sharp, blind",
      hardD: "Different target every round (4 to 9 s) and the clock hides after 0.5 s",
      unit: "ms off",
    },
    latido: {
      t: "Group beat",
      d: "Everyone taps to the beat. Cooperative mode with no surcharge",
      hardD: "Tempo speeds up halfway and the visual pulse fades for the last 3 beats. Still no surcharge",
      unit: "ms drift",
    },
    punteria: {
      t: "Aim",
      d: "Tap all 10 targets as soon as they appear",
      hardD: "Smaller targets that vanish after 1.2 s if missed; the last 3 move around",
      unit: "ms per target",
    },
    orden: {
      t: "Order",
      d: "Tap numbers 1 to 12 in order as fast as possible",
      hardD: "16 numbers in a 4×4 grid tapped backwards from 16 down to 1",
      unit: "ms per number",
    },
    colores: {
      t: "Colors",
      d: "Tap the ink color the word is printed in, not what it reads",
      hardD: "12 words and halfway through the rule flips to tapping what the word says",
      unit: "ms per word",
    },
    memoria: {
      t: "Memory",
      d: "Flip two cards at a time to match 6 pairs. Each miss adds 500 ms",
      hardD: "8 pairs with a shorter 400 ms peek and 500 ms penalty per miss",
      unit: "ms per card",
    },
    distinto: {
      t: "Odd shade",
      d: "Spot the slightly lighter tile across 6 grids",
      hardD: "8 grids scaling up to 6×6 with much subtler shade differences",
      unit: "ms per grid",
    },
    ruleta: { t: "Roulette", d: "Spin the wheel and one person in the group pays nothing", unit: "" },
    moneda: { t: "Coin flip", d: "One person steps up: guess right and pay nothing, miss and pay double", unit: "" },
  },
};

export const gameTitle = (game: GameKind, locale: Locale = "es") => GAME_TEXT[locale][game].t;
export const gameUnit = (game: GameKind, locale: Locale = "es") => GAME_TEXT[locale][game].unit;
export const gameDesc = (game: GameKind, difficulty: GameDifficulty = "normal", locale: Locale = "es") =>
  difficulty === "dificil" && GAME_TEXT[locale][game].hardD ? GAME_TEXT[locale][game].hardD : GAME_TEXT[locale][game].d;

const TITLES: Record<Locale, Partial<Record<GameKind, Partial<Record<Exclude<Phase, "done">, string>>>>> = {
  es: {
    reflejos: { wait: "Espera…", decoy: "Señal falsa", go: "Toca.", early: "Muy pronto" },
    latido: { wait: "Escucha…", go: "Pum.", early: "Sin ritmo" },
  },
  en: {
    reflejos: { wait: "Wait…", decoy: "Fake signal", go: "Tap.", early: "Too early" },
    latido: { wait: "Listen…", go: "Tap.", early: "Off beat" },
  },
};

const DEFAULT_TITLES: Record<Locale, Record<Exclude<Phase, "done">, string>> = {
  es: { ready: "Listos.", wait: "3, 2, 1…", decoy: "No toques", go: "Ya.", early: "Fuera de rango" },
  en: { ready: "Ready.", wait: "3, 2, 1…", decoy: "Do not tap", go: "Go.", early: "Out of range" },
};

export const phaseTitle = (game: GameKind, phase: Exclude<Phase, "done">, locale: Locale = "es") =>
  TITLES[locale][game]?.[phase] ?? DEFAULT_TITLES[locale][phase];

const boardEs = (ready: string): Copy => ({
  ready: `Toca para empezar. ${ready}`, wait: "Prepárate.", go: "", early: "Ese tiempo no cuenta. Toca para intentarlo otra vez.",
});
const boardEn = (ready: string): Copy => ({
  ready: `Tap to start. ${ready}`, wait: "Get ready.", go: "", early: "That time did not count. Tap to try again.",
});
const chanceEs = (ready: string): Copy => ({ ready, wait: "Preparando…", go: "", early: "" });
const chanceEn = (ready: string): Copy => ({ ready, wait: "Getting ready…", go: "", early: "" });

export const INSTRUCTIONS: Record<GameKind, Copy> = {
  reflejos: {
    ready: "Toca para empezar. Cuando la pantalla se ponga verde, toca lo más rápido que puedas. Adelantarse suma 300 ms.",
    wait: "No toques todavía.",
    go: "Lo más rápido que puedas.",
    early: "Tocaste antes de tiempo (+300 ms). Toca para volver a esperar.",
  },
  pulso: {
    ready: "Toca para arrancar el reloj. Se esconde al segundo y medio: toca de nuevo justo a los 5,00 s.",
    wait: "Prepárate.",
    go: "Toca en el segundo 5 exacto.",
    early: "Más de 5 s de error. Toca para intentarlo otra vez.",
  },
  latido: {
    ready: `Toca para empezar. Sigue el pulso de la pantalla con ${BEATS} toques.`,
    wait: "Ya viene el ritmo.",
    go: "",
    early: "Toca al menos 4 veces al ritmo. Toca para intentarlo otra vez.",
  },
  punteria: boardEs("Aparecen 10 blancos, uno por uno. Tocar fuera suma 0,3 s."),
  orden: boardEs("Toca los números del 1 al 12 en orden. Cada error suma 0,5 s."),
  colores: boardEs("Toca el color en que está escrita la palabra, no lo que dice. Cada error suma 1 s."),
  memoria: boardEs("Da vuelta las cartas de a dos hasta encontrar los 6 pares. Cada error suma 0,5 s."),
  distinto: boardEs("Un cuadro tiene otro tono. Encuéntralo en 6 tableros. Cada error suma 1 s."),
  ruleta: chanceEs("Gira la ruleta y una persona no paga su parte."),
  moneda: chanceEs("Quien se la juega elige cara o sello mientras el resto observa."),
};

const INSTRUCTIONS_EN: Record<GameKind, Copy> = {
  reflejos: {
    ready: "Tap to start. When the screen turns green, tap as fast as you can. False starts add 300 ms.",
    wait: "Do not tap yet.",
    go: "As fast as you can.",
    early: "You tapped too early (+300 ms). Tap to wait again.",
  },
  pulso: {
    ready: "Tap to start the clock. It hides after 1.5 s: tap again right at 5.00 s.",
    wait: "Get ready.",
    go: "Tap at 5 seconds sharp.",
    early: "More than 5 s off. Tap to try again.",
  },
  latido: {
    ready: `Tap to start. Follow the pulse on screen for ${BEATS} taps.`,
    wait: "Here comes the beat.",
    go: "",
    early: "Tap at least 4 times on beat. Tap to try again.",
  },
  punteria: boardEn("10 targets appear one by one. Missing adds 0.3 s."),
  orden: boardEn("Tap numbers 1 to 12 in order. Each mistake adds 0.5 s."),
  colores: boardEn("Tap the ink color of the word, not what it reads. Each mistake adds 1 s."),
  memoria: boardEn("Flip two cards at a time to find all 6 pairs. Each miss adds 0.5 s."),
  distinto: boardEn("One tile has a different shade. Spot it across 6 grids. Each miss adds 1 s."),
  ruleta: chanceEn("Spin the wheel and one person pays nothing."),
  moneda: chanceEn("The challenger calls heads or tails while everyone watches."),
};

/** Instrucción contextual según juego, fase, nivel, objetivo y locale. */
export function instructionFor(
  game: GameKind,
  phase: Exclude<Phase, "done">,
  difficulty: GameDifficulty = "normal",
  pulsoTargetMs = 5000,
  locale: Locale = "es",
): string {
  if (phase === "decoy") return locale === "en" ? "Do not tap. That is a fake signal." : "No toques. Es una señal falsa.";
  const base = locale === "en" ? INSTRUCTIONS_EN : INSTRUCTIONS;
  if (difficulty !== "dificil") return base[game][phase];

  const target = locale === "en" ? (pulsoTargetMs / 1000).toFixed(2) : formatSeconds(pulsoTargetMs);
  if (locale === "en") {
    if (game === "reflejos") {
      if (phase === "ready") return "Tap to start. Wait up to 6 s, ignore fake signals, and tap only on green. Each mistake adds 300 ms.";
      if (phase === "wait") return "Do not tap yet. Watch out for fake signals.";
    }
    if (game === "pulso") {
      if (phase === "ready") return `Tap to start the clock. It hides after 0.5 s: tap right at ${target} s.`;
      if (phase === "go") return `Tap right at ${target} s.`;
      if (phase === "early") return "Too far from the target. Tap to try again.";
    }
    if (game === "latido" && phase === "ready") return `Tap to start. Follow the beat for ${BEATS} taps: it speeds up halfway and fades out at the end.`;
    if (game === "punteria" && phase === "ready") return "Tap to start. 10 smaller targets: they vanish in 1.2 s and the last 3 move.";
    if (game === "orden" && phase === "ready") return "Tap to start. Tap numbers backwards from 16 down to 1. Each mistake adds 0.5 s.";
    if (game === "colores" && phase === "ready") return "Tap to start. 12 words: start with ink color, then switch halfway to what the word says.";
    if (game === "memoria" && phase === "ready") return "Tap to start. Match all 8 pairs with a 0.4 s peek. Each miss adds 0.5 s.";
    if (game === "distinto" && phase === "ready") return "Tap to start. Spot the different tile across 8 grids up to 6×6. Each miss adds 1 s.";
    return base[game][phase];
  }

  if (game === "reflejos") {
    if (phase === "ready") return "Toca para empezar. Espera hasta 6 s, ignora señales falsas y toca solo en verde. Cada error suma 300 ms.";
    if (phase === "wait") return "No toques todavía. Ojo con las señales falsas.";
  }
  if (game === "pulso") {
    if (phase === "ready") return `Toca para arrancar el reloj. Se esconde a los 0,5 s: toca justo a los ${target} s.`;
    if (phase === "go") return `Toca justo a los ${target} s.`;
    if (phase === "early") return "Quedaste muy lejos del objetivo. Toca para intentarlo otra vez.";
  }
  if (game === "latido" && phase === "ready") return `Toca para empezar. Sigue el pulso con ${BEATS} toques: acelera a mitad y se apaga al final.`;
  if (game === "punteria" && phase === "ready") return "Toca para empezar. 10 blancos más chicos: desaparecen en 1,2 s y los últimos 3 se mueven.";
  if (game === "orden" && phase === "ready") return "Toca para empezar. Toca los números del 16 al 1 al revés. Cada error suma 0,5 s.";
  if (game === "colores" && phase === "ready") return "Toca para empezar. 12 palabras: parte por el color de la tinta y a mitad cambia a lo que dice la palabra.";
  if (game === "memoria" && phase === "ready") return "Toca para empezar. Encuentra los 8 pares con vistazo de 0,4 s. Cada error suma 0,5 s.";
  if (game === "distinto" && phase === "ready") return "Toca para empezar. Encuentra el cuadro distinto en 8 tableros hasta 6×6. Cada error suma 1 s.";
  return base[game][phase];
}
