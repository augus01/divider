import { describe, expect, it } from "vitest";
import { canSaveReview, keepReading, mergeReading, takeReading, type Reading } from "./review";

describe("canSaveReview", () => {
  const pizza = { kind: "item", name: "Pizza", amount: "8000" } as const;

  it.each(["", "0", "sin monto"])("blocks a named item with amount %j even when the total matches", (amount) => {
    expect(canSaveReview([pizza, { kind: "item", name: "Jugo", amount }], 0)).toBe(false);
  });

  it("allows a blank starter row alongside a completed item", () => {
    expect(canSaveReview([pizza, { kind: "item", name: "", amount: "" }], 0)).toBe(true);
    expect(canSaveReview([pizza, { kind: "item", name: "  ", amount: "" }], 0)).toBe(true);
  });

  it("blocks a named discount with no amount", () => {
    expect(canSaveReview([pizza, { kind: "discount", name: "Descuento", amount: "" }], 0)).toBe(false);
  });

  it("allows saving after completing or removing the named row", () => {
    expect(canSaveReview([pizza, { kind: "item", name: "Jugo", amount: "2000" }], 0)).toBe(true);
    expect(canSaveReview([pizza], 0)).toBe(true);
  });

  it("blocks an amount over 100.000.000 and allows the limit itself", () => {
    expect(canSaveReview([{ kind: "item", name: "Yate", amount: "100000001" }], 0)).toBe(false);
    expect(canSaveReview([{ kind: "item", name: "Yate", amount: "100.000.000" }], 0)).toBe(true);
  });
});

describe("mergeReading", () => {
  const current = [
    { id: "a", kind: "item", name: "Pizza", line_total: 8000 },
    { id: "b", kind: "item", name: "Jugo", line_total: 2000 },
  ] as const;
  const reading = (items: Reading["items"]): Reading => ({ merchant: null, total: 0, tip_pct: 0, items });

  it("conserva el id de lo que no cambia y marca lo nuevo y lo que ya no está", () => {
    const { rows, gone } = mergeReading([...current], reading([
      { kind: "item", name: "pizza ", qty: 1, line_total: 8000 },
      { kind: "item", name: "Jugo", qty: 1, line_total: 2500 },
      { kind: "discount", name: "Promo", qty: 1, line_total: -500 },
    ]));
    expect(rows.map((r) => [r.id, r.fresh, r.amount])).toEqual([["a", false, "8000"], [undefined, true, "2500"], [undefined, true, "500"]]);
    expect(gone).toEqual(["Jugo"]);
  });

  it("no reutiliza el mismo ítem guardado para dos líneas iguales", () => {
    const twice = { kind: "item", name: "Pizza", qty: 1, line_total: 8000 } as const;
    expect(mergeReading([...current], reading([twice, twice])).rows.map((r) => r.id)).toEqual(["a", undefined]);
  });

  it("entrega la lectura pendiente una sola vez", () => {
    keepReading("r1", reading([]));
    expect(takeReading("r1")).toBeDefined();
    expect(takeReading("r1")).toBeUndefined();
  });
});
