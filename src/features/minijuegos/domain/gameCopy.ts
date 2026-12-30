import type { GameKind } from "./games";

export type Phase = "ready" | "wait" | "go" | "early" | "done";
export const BEATS = 8;

type Copy = Record<Exclude<Phase, "done">, string>;

const TITLES: Partial<Record<GameKind, Partial<Copy>>> = {
  reflejos: { wait: "Espera…", go: "Toca.", early: "Muy pronto" },
  latido: { wait: "Escucha…", go: "Pum.", early: "Sin ritmo" },
};

export const phaseTitle = (game: GameKind, phase: Exclude<Phase, "done">) =>
  TITLES[game]?.[phase] ?? { ready: "Listos.", wait: "3, 2, 1…", go: "Ya.", early: "Fuera de rango" }[phase];

const board = (ready: string): Copy => ({
  ready: `Toca para empezar. ${ready}`, wait: "Prepárate.", go: "", early: "Ese tiempo no cuenta. Toca para intentarlo otra vez.",
});

const chance = (ready: string): Copy => ({ ready, wait: "Preparando…", go: "", early: "" });

/** Instrucciones de cada juego según la fase. */
export const INSTRUCTIONS: Record<GameKind, Copy> = {
  reflejos: {
    ready: "Toca para empezar. Cuando la pantalla se ponga verde, toca lo más rápido que puedas.",
    wait: "No toques todavía.",
    go: "Lo más rápido que puedas.",
    early: "Tocaste antes de tiempo. Toca para intentarlo otra vez.",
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
  memoria: board("Da vuelta las cartas de a dos hasta encontrar los 6 pares."),
  distinto: board("Un cuadro tiene otro tono. Encuéntralo en 6 tableros. Cada error suma 1 s."),
  ruleta: chance("Gira la ruleta y una persona no paga su parte."),
  moneda: chance("Quien se la juega elige cara o sello mientras el resto observa."),
};
