import { describe, expect, it } from "vitest";
import { canSaveReview, claimedItemIds } from "./review";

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

describe("claimedItemIds", () => {
  const table = {
    receipts: [{ id: "r1" }, { id: "r2" }],
    items: [{ id: "a", receipt_id: "r1" }, { id: "b", receipt_id: "r1" }, { id: "c", receipt_id: "r2" }],
    claims: [{ item_id: "a" }, { item_id: "c" }],
  } as Parameters<typeof claimedItemIds>[0];

  it("devuelve solo los ítems marcados de la boleta que se reemplaza", () => {
    expect(claimedItemIds(table)).toEqual(["a"]);
    expect(claimedItemIds(table, "r2")).toEqual(["c"]);
    expect(claimedItemIds({ ...table, claims: [] })).toEqual([]);
  });
});
