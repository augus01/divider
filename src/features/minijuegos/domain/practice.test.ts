import { describe, expect, it } from "vitest";
import { hasPracticed, markPracticed, practiceKey } from "./practice";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
  };
}

describe("practice", () => {
  it("tracks a single practice attempt per bill, round key, game and difficulty", () => {
    const store = memoryStorage();
    expect(practiceKey("b1", "primera", "orden", "dificil")).toBe("divider:practica:b1:primera:orden:dificil");
    expect(hasPracticed("b1", "primera", "orden", "dificil", store)).toBe(false);

    markPracticed("b1", "primera", "orden", "dificil", store);
    expect(hasPracticed("b1", "primera", "orden", "dificil", store)).toBe(true);
    expect(hasPracticed("b1", "primera", "orden", "normal", store)).toBe(false);
    expect(hasPracticed("b1", "primera", "memoria", "dificil", store)).toBe(false);
    expect(hasPracticed("b1", "round-2", "orden", "dificil", store)).toBe(false);
  });
});
