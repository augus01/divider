import { describe, expect, it } from "vitest";
import { normalize } from "../../supabase/functions/parse-receipt/normalize.ts";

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

  it.each(["1.000", "10%"])("ya incluida en el total (%s): queda como línea y no se suma de nuevo", (tip_suggested) => {
    const n = normalize({ items, tip_suggested, total: "11.000" });
    expect(n).toMatchObject({ tip_pct: 0, total: 11000, computed: 11000, ok: true });
    expect(n.items.at(-1)).toMatchObject({ name: "Propina incluida", line_total: 1000 });
  });

  it("no la cuenta dos veces si también viene como ítem", () => {
    const withTip = [...items, { name: "Propina 10%", line_total: "1.000" }];
    expect(normalize({ items: withTip, tip_suggested: "1.000", total: "11.000" })).toMatchObject({ tip_pct: 0, computed: 11000, ok: true });
    expect(normalize({ items: withTip, total: "10.000" })).toMatchObject({ tip_pct: 10, computed: 10000, ok: true });
  });
});
