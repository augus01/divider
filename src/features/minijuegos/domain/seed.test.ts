import { describe, expect, it } from "vitest";
import { createRng, hashSeed } from "./seed";

describe("seed", () => {
  it("produces identical sequences for the same seed and salt", () => {
    const a = createRng("round-123", "memoria:dificil");
    const b = createRng("round-123", "memoria:dificil");
    const seqA = Array.from({ length: 25 }, () => a());
    const seqB = Array.from({ length: 25 }, () => b());
    expect(seqA).toEqual(seqB);
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("produces different sequences for different round ids or salts", () => {
    const first = Array.from({ length: 12 }, createRng("round-1", "orden:normal"));
    const second = Array.from({ length: 12 }, createRng("round-2", "orden:normal"));
    const hard = Array.from({ length: 12 }, createRng("round-1", "orden:dificil"));
    expect(first).not.toEqual(second);
    expect(first).not.toEqual(hard);
  });

  it("hashes empty and non-empty strings to unsigned 32-bit integers", () => {
    expect(hashSeed("")).toBeGreaterThanOrEqual(0);
    expect(hashSeed("abc")).not.toBe(hashSeed("abd"));
  });
});
