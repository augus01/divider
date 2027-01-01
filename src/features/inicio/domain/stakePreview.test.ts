import { describe, expect, it } from "vitest";
import { STAKE_AMOUNTS, STAKE_BASE, STAKE_PCTS, STAKE_PEOPLE, stakePreview } from "./stakePreview";

describe("stakePreview", () => {
  it("reparte un recargo porcentual y conserva el total del grupo", () => {
    const preview = stakePreview("recargo", 10);
    expect(preview).toEqual({
      extra: 1_000,
      lastPays: 11_000,
      othersPay: [9_500, 9_500],
      total: STAKE_BASE * STAKE_PEOPLE,
    });
  });

  it("mantiene el total y el descuento parejo con todos los porcentajes y montos sugeridos", () => {
    for (const pct of STAKE_PCTS) {
      const preview = stakePreview("recargo", pct);
      expect(preview.total).toBe(STAKE_BASE * STAKE_PEOPLE);
      expect(preview.othersPay[0]).toBe(preview.othersPay[1]);
      expect(preview.lastPays).toBeGreaterThan(STAKE_BASE);
      expect(preview.othersPay[0]).toBeLessThan(STAKE_BASE);
    }
    for (const amount of STAKE_AMOUNTS) {
      const preview = stakePreview("monto", amount);
      expect(preview.total).toBe(STAKE_BASE * STAKE_PEOPLE);
      expect(preview.extra).toBe(amount);
      expect(preview.othersPay[0]).toBe(preview.othersPay[1]);
    }
  });

  it("calcula el monto fijo sin superar lo que pueden absorber los demás", () => {
    expect(stakePreview("monto", 2_000)).toEqual({
      extra: 2_000,
      lastPays: 12_000,
      othersPay: [9_000, 9_000],
      total: STAKE_BASE * STAKE_PEOPLE,
    });
    expect(stakePreview("monto", 50_000)).toEqual({
      extra: STAKE_BASE * (STAKE_PEOPLE - 1),
      lastPays: STAKE_BASE * STAKE_PEOPLE,
      othersPay: [0, 0],
      total: STAKE_BASE * STAKE_PEOPLE,
    });
  });

  it("no cobra nada con valores en cero o negativos", () => {
    expect(stakePreview("recargo", 0).extra).toBe(0);
    expect(stakePreview("monto", -500).extra).toBe(0);
  });
});
