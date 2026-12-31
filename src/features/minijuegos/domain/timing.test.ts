import { describe, expect, it } from "vitest";
import { plausible, scoreRange } from "./games";
import {
  latidoConfig,
  latidoScore,
  pulsoConfig,
  pulsoScore,
  REFLEJOS_PENALTY_MS,
  reflejosScore,
  reflejosTrial,
} from "./timing";

describe("reflejos", () => {
  it("generates deterministic waits per round id and stays inside each difficulty range", () => {
    const a = reflejosTrial("round-abc", "normal", 0);
    const b = reflejosTrial("round-abc", "normal", 0);
    expect(a).toEqual(b);
    expect(a.decoyAtMs).toBeNull();

    let decoySeen = false;
    let overFourSecSeen = false;
    for (let i = 0; i < 80; i++) {
      const normal = reflejosTrial(`r-${i}`, "normal", 0);
      expect(normal.waitMs).toBeGreaterThanOrEqual(1500);
      expect(normal.waitMs).toBeLessThanOrEqual(4000);
      expect(normal.decoyAtMs).toBeNull();

      const hard = reflejosTrial(`r-${i}`, "dificil", 0);
      expect(hard.waitMs).toBeGreaterThanOrEqual(1500);
      expect(hard.waitMs).toBeLessThanOrEqual(6000);
      if (hard.waitMs > 4000) overFourSecSeen = true;
      if (hard.decoyAtMs != null) {
        decoySeen = true;
        expect(hard.decoyAtMs).toBeGreaterThanOrEqual(700);
        expect(hard.decoyAtMs + hard.decoyDurationMs).toBeLessThan(hard.waitMs);
      }
    }
    expect(decoySeen).toBe(true);
    expect(overFourSecSeen).toBe(true);
  });

  it("uses distinct deterministic waits on retries after early taps", () => {
    const first = reflejosTrial("round-retry", "dificil", 0);
    const second = reflejosTrial("round-retry", "dificil", 1);
    expect(first.waitMs).not.toBe(second.waitMs);
  });

  it("adds 300 ms per early tap in both Normal and Dificil and clamps penalties to max", () => {
    expect(reflejosScore(240, 0, "normal")).toBe(240);
    expect(reflejosScore(240, 1, "normal")).toBe(240 + REFLEJOS_PENALTY_MS);
    expect(reflejosScore(240, 3, "dificil")).toBe(240 + 3 * REFLEJOS_PENALTY_MS);
    expect(reflejosScore(80, 2, "normal")).toBe(80);
    expect(plausible("reflejos", reflejosScore(80, 2, "normal"), "normal")).toBe(false);
    expect(reflejosScore(4800, 5, "normal")).toBe(scoreRange("reflejos", "normal").max);
    expect(reflejosScore(5600, 5, "dificil")).toBe(scoreRange("reflejos", "dificil").max);
  });
});

describe("pulso", () => {
  it("keeps 5 s and 1,5 s hide in Normal, and deterministic 4–9 s with 0,5 s hide in Dificil", () => {
    expect(pulsoConfig("round-1", "normal")).toEqual({ targetMs: 5000, hideAtMs: 1500 });
    const h1 = pulsoConfig("round-same", "dificil");
    const h2 = pulsoConfig("round-same", "dificil");
    expect(h1).toEqual(h2);
    expect(h1.hideAtMs).toBe(500);

    const targets = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const cfg = pulsoConfig(`pulso-${i}`, "dificil");
      expect(cfg.hideAtMs).toBe(500);
      expect(cfg.targetMs).toBeGreaterThanOrEqual(4000);
      expect(cfg.targetMs).toBeLessThanOrEqual(9000);
      targets.add(cfg.targetMs);
    }
    expect(targets.size).toBeGreaterThan(4);
    expect(pulsoScore(7240, 7000)).toBe(240);
  });
});

describe("latido", () => {
  it("keeps constant 600 ms rhythm in Normal and accelerates after beat 4 while hiding last 3 visual beats in Dificil", () => {
    const normal = latidoConfig("normal");
    expect(normal.accelerateAtBeat).toBeNull();
    expect(normal.hideVisualFromBeat).toBeNull();
    expect(normal.timesMs.slice(0, 9)).toEqual([0, 600, 1200, 1800, 2400, 3000, 3600, 4200, 4800]);

    const hard = latidoConfig("dificil");
    expect(hard.accelerateAtBeat).toBe(5);
    expect(hard.hideVisualFromBeat).toBe(6);
    expect(hard.timesMs[4] - hard.timesMs[3]).toBe(600);
    expect(hard.timesMs[5] - hard.timesMs[4]).toBe(420);
    expect(hard.timesMs[8] - hard.timesMs[7]).toBe(420);

    expect(latidoScore(hard.timesMs.slice(1, 9), "dificil")).toBe(0);
    expect(latidoScore(hard.timesMs.slice(1, 9).map((t) => t + 35), "dificil")).toBe(35);
    expect(latidoScore([600, 1200, 1800], "dificil")).toBe(9999);
  });
});
