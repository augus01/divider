import type { GameDifficulty, GameKind } from "./games";
import { formatSeconds, LATIDO_BEATS } from "./timing";

export type Phase = "ready" | "wait" | "decoy" | "go" | "early" | "done";
export const BEATS = LATIDO_BEATS;

type Copy = Record<Exclude<Phase, "done" | "decoy">, string>;

const TITLES: Partial<Record<GameKind, Partial<Record<Exclude<Phase, "done">, string>>>> = {
  reflejos: { wait: "Espera…", decoy: "Señal falsa", go: "Toca.", early: "Muy pronto" },
  latido: { wait: "Escucha…", go: "Pum.", early: "Sin ritmo" },
};

export const phaseTitle = (game: GameKind, phase: Exclude<Phase, "done">) =>
  TITLES[game]?.[phase] ?? { ready: "Listos.", wait: "3, 2, 1…", decoy: "No toques", go: "Ya.", early: "Fuera de rango" }[phase];

const board = (ready: string): Copy => ({
  ready: `Toca para empezar. ${ready}`, wait: "Prepárate.", go: "", early: "Ese tiempo no cuenta. Toca para intentarlo otra vez.",
});

const chance = (ready: string): Copy => ({ ready, wait: "Preparando…", go: "", early: "" });

/** Instrucciones base de cada juego en Normal. */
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
  punteria: board("Aparecen 10 blancos, uno por uno. Tocar fuera suma 0,3 s."),
  orden: board("Toca los números del 1 al 12 en orden. Cada error suma 0,5 s."),
  colores: board("Toca el color en que está escrita la palabra, no lo que dice. Cada error suma 1 s."),
  memoria: board("Da vuelta las cartas de a dos hasta encontrar los 6 pares. Cada error suma 0,5 s."),
  distinto: board("Un cuadro tiene otro tono. Encuéntralo en 6 tableros. Cada error suma 1 s."),
  ruleta: chance("Gira la ruleta y una persona no paga su parte."),
  moneda: chance("Quien se la juega elige cara o sello mientras el resto observa."),
};

/** Instrucción contextual según juego, fase, nivel y objetivo (para Pulso). */
export function instructionFor(
  game: GameKind,
  phase: Exclude<Phase, "done">,
  difficulty: GameDifficulty = "normal",
  pulsoTargetMs = 5000,
): string {
  if (phase === "decoy") return "No toques. Es una señal falsa.";
  if (difficulty !== "dificil") return INSTRUCTIONS[game][phase];

  if (game === "reflejos") {
    if (phase === "ready") return "Toca para empezar. Espera hasta 6 s, ignora señales falsas y toca solo en verde. Cada error suma 300 ms.";
    if (phase === "wait") return "No toques todavía. Ojo con las señales falsas.";
  }
  if (game === "pulso") {
    const target = formatSeconds(pulsoTargetMs);
    if (phase === "ready") return `Toca para arrancar el reloj. Se esconde a los 0,5 s: toca justo a los ${target} s.`;
    if (phase === "go") return `Toca justo a los ${target} s.`;
    if (phase === "early") return "Quedaste muy lejos del objetivo. Toca para intentarlo otra vez.";
  }
  if (game === "latido" && phase === "ready") {
    return `Toca para empezar. Sigue el pulso con ${BEATS} toques: acelera a mitad y se apaga al final.`;
  }
  if (game === "punteria" && phase === "ready") {
    return "Toca para empezar. 10 blancos más chicos: desaparecen en 1,2 s y los últimos 3 se mueven.";
  }
  if (game === "orden" && phase === "ready") {
    return "Toca para empezar. Toca los números del 16 al 1 al revés. Cada error suma 0,5 s.";
  }
  if (game === "colores" && phase === "ready") {
    return "Toca para empezar. 12 palabras: parte por el color de la tinta y a mitad cambia a lo que dice la palabra.";
  }
  if (game === "memoria" && phase === "ready") {
    return "Toca para empezar. Encuentra los 8 pares con vistazo de 0,4 s. Cada error suma 0,5 s.";
  }
  if (game === "distinto" && phase === "ready") {
    return "Toca para empezar. Encuentra el cuadro distinto en 8 tableros hasta 6×6. Cada error suma 1 s.";
  }
  return INSTRUCTIONS[game][phase];
}
