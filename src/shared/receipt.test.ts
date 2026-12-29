import { describe, expect, it } from "vitest";
import { normalize } from "./receipt.ts";

describe("normalize currency", () => {
  it.each([
    [" usd ", "USD"],
    ["eur", "EUR"],
    ["US$", "CLP"],
    ["ZZZ", "CLP"],
    ["USD extra", "CLP"],
    ["$", "CLP"],
    [undefined, "CLP"],
  ])("normaliza %j como %s", (currency, expected) => {
    const receipt = normalize({ currency, items: [{ name: "Pizza", line_total: "12990" }], total: "12990" });
    expect(receipt.currency).toBe(expected);
  });
});

describe("normalize tip", () => {
  const items = [{ name: "Pizza", line_total: "8.000" }, { name: "Jugo", line_total: "2.000" }];

  it.each([
    ["sin propina impresa", undefined, "10.000", 0],
    ["propina en cero", "$ 0", "10.000", 0],
    ["sugerida aparte", "1.000", "10.000", 10],
    ["sugerida solo como porcentaje", "10%", "10.000", 10],
    ["sugerida con porcentaje y monto", "10% $1.000", "10.000", 10],
    ["sugerida en una boleta que no cuadra", "1.000", "12.500", 10],
  ])("%s", (_, tip_suggested, total, tip_pct) => {
    expect(normalize({ items, tip_suggested, total })).toMatchObject({ tip_pct, computed: 10000 });
  });

  it.each(["1.000", "10%"])("ya sumada al total impreso (%s): no queda como ítem y se cobra una sola vez", (tip_suggested) => {
    const n = normalize({ items, tip_suggested, total: "11.000" });
    expect(n).toMatchObject({ tip_pct: 10, total: 10000, computed: 10000, ok: true });
    expect(n.items.map((it) => it.name)).toEqual(["Pizza", "Jugo"]);
  });

  it("una propina leída como descuento no descuenta ni se cobra dos veces", () => {
    const n = normalize({ items, discounts: [{ name: "Propina sugerida", amount: "-10" }], tip_suggested: "10%", total: "11.000" });
    expect(n).toMatchObject({ tip_pct: 10, total: 10000, computed: 10000, discount_total: 0, discounts: [], ok: true });
    expect(normalize({ items, discounts: [{ name: "Propina sugerida 10%", amount: "10" }], total: "11.000" }))
      .toMatchObject({ tip_pct: 10, total: 10000, computed: 10000, ok: true });
    expect(normalize({ items, discounts: [{ name: "Propina sugerida", amount: "10" }], total: "10.000" }))
      .toMatchObject({ tip_pct: 10, total: 10000, ok: true });
  });

  it("un total mayor sin propina a la vista no se toma por propina", () => {
    expect(normalize({ items, total: "11.000" })).toMatchObject({ tip_pct: 0, total: 11000, ok: false });
  });

  it("usa el porcentaje impreso, no siempre 10%", () => {
    expect(normalize({ items, tip_suggested: "1.500", total: "11.500" })).toMatchObject({ tip_pct: 15, total: 10000, ok: true });
  });

  it("no la cuenta dos veces si también viene como ítem", () => {
    const withTip = [...items, { name: "Propina 10%", line_total: "1.000" }];
    expect(normalize({ items: withTip, tip_suggested: "1.000", total: "11.000" })).toMatchObject({ tip_pct: 10, total: 10000, computed: 10000, ok: true });
    expect(normalize({ items: withTip, total: "10.000" })).toMatchObject({ tip_pct: 10, computed: 10000, ok: true });
    expect(normalize({ items: withTip, total: "11.000" }).items).toHaveLength(2);
  });
});

describe("normalize amount limit", () => {
  it("trata como no leído un monto sobre 100.000.000", () => {
    const n = normalize({
      items: [{ name: "Pizza", line_total: "8000" }, { name: "Mal leído", line_total: "65000000000000" }, { name: "Vino", qty: "99999", unit_price: "9000", line_total: "" }],
      total: "65000000000000",
    });
    expect(n.items.map((it) => it.name)).toEqual(["Pizza", "Vino"]);
    expect(n.items[1]).toMatchObject({ qty: 1, line_total: 9000 });
    expect(n.total).toBeNull();
  });
});
