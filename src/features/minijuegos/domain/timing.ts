import { scoreRange, type GameDifficulty } from "./games";
import { createRng } from "./seed";

export const REFLEJOS_PENALTY_MS = 300;
export const REFLEJOS_DECOY_DURATION_MS = 650;
export const LATIDO_BEATS = 8;
export const LATIDO_MIN_TAPS = 4;

export type ReflejosTrial = {
  waitMs: number;
  decoyAtMs: number | null;
  decoyDurationMs: number;
};

/** Espera y posible señal falsa deterministas para Reflejos según la semilla, dificultad e intento. */
export function reflejosTrial(seed: string, difficulty: GameDifficulty, attempt = 0): ReflejosTrial {
  const rng = createRng(seed, `reflejos:${difficulty}:${attempt}`);
  const spanMs = difficulty === "dificil" ? 4500 : 2500;
  const waitMs = Math.round(1500 + rng() * spanMs);

  if (difficulty !== "dificil" || waitMs < 2100) {
    return { waitMs, decoyAtMs: null, decoyDurationMs: REFLEJOS_DECOY_DURATION_MS };
  }

  const hasDecoy = rng() < 0.65;
  if (!hasDecoy) {
    return { waitMs, decoyAtMs: null, decoyDurationMs: REFLEJOS_DECOY_DURATION_MS };
  }

  const earliest = 700;
  const latest = waitMs - REFLEJOS_DECOY_DURATION_MS - 450;
  if (latest <= earliest) {
    return { waitMs, decoyAtMs: null, decoyDurationMs: REFLEJOS_DECOY_DURATION_MS };
  }
  const decoyAtMs = Math.round(earliest + rng() * (latest - earliest));
  return { waitMs, decoyAtMs, decoyDurationMs: REFLEJOS_DECOY_DURATION_MS };
}

/** Puntaje final de Reflejos: suma 300 ms por cada adelantamiento o señal falsa, topado al máximo del nivel. */
export function reflejosScore(reactionMs: number, falseStarts: number, difficulty: GameDifficulty): number {
  const { min, max } = scoreRange("reflejos", difficulty);
  const raw = Math.round(reactionMs);
  if (raw < min) return raw;
  return Math.min(max, Math.round(reactionMs + Math.max(0, falseStarts) * REFLEJOS_PENALTY_MS));
}

export type PulsoConfig = {
  targetMs: number;
  hideAtMs: number;
};

const PULSO_HARD_TARGETS_MS = [4000, 4500, 5000, 5500, 6000, 6500, 7000, 7500, 8000, 8500, 9000] as const;

/** Objetivo y tiempo en que se esconde el reloj de Pulso, idénticos para toda la ronda. */
export function pulsoConfig(seed: string, difficulty: GameDifficulty): PulsoConfig {
  if (difficulty !== "dificil") {
    return { targetMs: 5000, hideAtMs: 1500 };
  }
  const rng = createRng(seed, "pulso:dificil");
  const idx = Math.floor(rng() * PULSO_HARD_TARGETS_MS.length);
  return { targetMs: PULSO_HARD_TARGETS_MS[idx], hideAtMs: 500 };
}

export function pulsoScore(stoppedMs: number, targetMs: number): number {
  return Math.round(Math.abs(stoppedMs - targetMs));
}

export function formatSeconds(ms: number): string {
  return (ms / 1000).toFixed(2).replace(".", ",");
}

export type LatidoConfig = {
  beats: number;
  /** Tiempos relativos al inicio (ms) de cada pulso, incluyendo el pulso 0 y pulsos extra de cierre. */
  timesMs: number[];
  /** Momento de cierre automático si faltan toques. */
  stopAtMs: number;
  /** Índice de pulso (1-based) desde el cual se acelera el ritmo en Difícil. */
  accelerateAtBeat: number | null;
  /** Índice de pulso (1-based) desde el cual se apaga el pulso visual (últimos 3 toques en Difícil). */
  hideVisualFromBeat: number | null;
};

const NORMAL_BEAT_MS = 600;
const FAST_BEAT_MS = 420;

/** Calendario de pulsos para Latido grupal en Normal y Difícil. */
export function latidoConfig(difficulty: GameDifficulty): LatidoConfig {
  const totalScheduled = LATIDO_BEATS + 2;
  const timesMs: number[] = [0];
  let current = 0;
  for (let i = 1; i <= totalScheduled; i++) {
    const step = difficulty === "dificil" && i > 4 ? FAST_BEAT_MS : NORMAL_BEAT_MS;
    current += step;
    timesMs.push(current);
  }
  return {
    beats: LATIDO_BEATS,
    timesMs,
    stopAtMs: current,
    accelerateAtBeat: difficulty === "dificil" ? 5 : null,
    hideVisualFromBeat: difficulty === "dificil" ? LATIDO_BEATS - 2 : null,
  };
}

/** Calcula el desfase promedio (ms) de los toques contra el pulso más cercano del calendario. */
export function latidoScore(tapRelTimes: readonly number[], difficulty: GameDifficulty): number {
  if (tapRelTimes.length < LATIDO_MIN_TAPS) return 9999;
  const { timesMs } = latidoConfig(difficulty);
  let sum = 0;
  for (const rel of tapRelTimes) {
    let best = Number.POSITIVE_INFINITY;
    for (const beatMs of timesMs) {
      const diff = Math.abs(rel - beatMs);
      if (diff < best) best = diff;
    }
    sum += best;
  }
  return Math.round(sum / tapRelTimes.length);
}
