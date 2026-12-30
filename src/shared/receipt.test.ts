import { describe, expect, it } from "vitest";
import { normalize, parseQtyInfo } from "./receipt.ts";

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

describe("parseQtyInfo", () => {
  it("interpreta cantidades enteras, pares cantidad×precio y pesos sin adivinar", () => {
    expect(parseQtyInfo("")).toEqual({ qty: 1, unitFromQty: null, valid: true });
    expect(parseQtyInfo("2")).toEqual({ qty: 2, unitFromQty: null, valid: true });
    expect(parseQtyInfo("x 2")).toEqual({ qty: 2, unitFromQty: null, valid: true });
    expect(parseQtyInfo("3 uds.")).toEqual({ qty: 3, unitFromQty: null, valid: true });
    expect(parseQtyInfo("2X1.490")).toEqual({ qty: 2, unitFromQty: 1490, valid: true });
    expect(parseQtyInfo("x 0.764 KG")).toEqual({ qty: 1, unitFromQty: null, valid: true });
    expect(parseQtyInfo("0.764")).toEqual({ qty: 1, unitFromQty: null, valid: true });
    expect(parseQtyInfo("99999")).toEqual({ qty: 1, unitFromQty: null, valid: false });
    expect(parseQtyInfo("abc")).toEqual({ qty: 1, unitFromQty: null, valid: false });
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
    expect(n.items[1]).toMatchObject({ qty: 1, line_total: 9000, needs_review: true });
    expect(n.total).toBeNull();
    expect(n.issues.map((i) => i.code)).toContain("unreadable_item");
  });
});

describe("normalize cálculos en código y marcas por revisar", () => {
  it("calcula el total de línea en código cuando falta y marca si cantidad × precio unitario no coincide", () => {
    const calc = normalize({
      items: [{ name: "Hielo cubos", qty: "2", unit_price: "1.490", line_total: "" }],
      total: "2.980",
    });
    expect(calc.items[0]).toMatchObject({ qty: 2, unit_price: 1490, line_total: 2980, needs_review: false });
    expect(calc.ok).toBe(true);

    const bad = normalize({
      items: [{ name: "Hielo cubos", qty: "2", unit_price: "1.490", line_total: "3.500" }],
      total: "3.500",
    });
    expect(bad.items[0]).toMatchObject({ qty: 2, unit_price: 1490, line_total: 3500, needs_review: true });
    expect(bad.ok).toBe(false);
  });

  it("mantiene un ítem con monto ilegible marcado por revisar y omite modificadores de $0", () => {
    const n = normalize({
      items: [
        { name: "Schop", line_total: "2.790" },
        { name: "Michelada", line_total: "$0" },
        { name: "Papas borrosas", line_total: "" },
      ],
      total: "2.790",
    });
    expect(n.items.map((it) => [it.name, it.line_total, it.needs_review])).toEqual([
      ["Schop", 2790, false],
      ["Papas borrosas", 0, true],
    ]);
    expect(n.ok).toBe(false);
  });

  it("boleta supermercado con pesos, 2Xprecio y descuentos negativos en línea", () => {
    const n = normalize({
      merchant: "Lider Buin",
      items: [
        { name: "ELITE 45MX4", line_total: "$ 3.000" },
        { name: "HIELO CUBOS", qty: "2X1.490", line_total: "$ 2.980" },
        { name: "PAN CHOCOSIT", qty: "x 0.764 KG", line_total: "$ 2.284" },
        { name: "TOALLA NSPA", line_total: "$ 10.990" },
        { name: "RF Precio Antes Ahora", line_total: "-4.400" },
      ],
      subtotal: "14.854",
      total: "14.854",
    });
    expect(n.items.map((it) => [it.name, it.qty, it.line_total, it.needs_review])).toEqual([
      ["ELITE 45MX4", 1, 3000, false],
      ["HIELO CUBOS", 2, 2980, false],
      ["PAN CHOCOSIT", 1, 2284, false],
      ["TOALLA NSPA", 1, 10990, false],
    ]);
    expect(n.discounts).toEqual([{ name: "RF Precio Antes Ahora", amount: -4400 }]);
    expect(n).toMatchObject({ total: 14854, computed: 14854, tip_pct: 0, ok: true, issues: [] });
  });

  it("boleta con total antes y después de propina (El Rey de las Micheladas Providencia)", () => {
    const n = normalize({
      merchant: "EL REY DE LAS MICHELADAS PROVIDENCIA",
      items: [
        { name: "CRISTAL 500CC", qty: "2", line_total: "$5.980" },
        { name: "CRISTAL 500CC", qty: "3", line_total: "$8.970" },
        { name: "MO XL BACARDI COCON", qty: "1", line_total: "$5.990" },
        { name: "MO XL BACARDI COCON", qty: "1", line_total: "$5.990" },
      ],
      total_without_tip: "$26.930",
      tip_percent: "10,00 %",
      tip_amount: "$2.693",
      total: "$29.623",
    });
    expect(n).toMatchObject({ total: 26930, computed: 26930, tip_amount: 2693, tip_pct: 10, ok: true, issues: [] });
  });

  it("boleta con propina redondeada y diferencia de $3 en el total final (marca por revisar sin duplicar propina)", () => {
    const n = normalize({
      merchant: "EL REY DE LAS MICHELADAS",
      items: [
        { name: "Vodka Eristof", qty: "x 2", line_total: "$5,580" },
        { name: "Agranda A Xl", qty: "x 2", line_total: "$1,980" },
        { name: "Chirimoya Alegre", qty: "x 2", line_total: "$0" },
        { name: "Tequila Sombrero Negro", qty: "x 2", line_total: "$5,580" },
        { name: "Agranda A Xl", qty: "x 2", line_total: "$1,980" },
        { name: "Schop 500cc Becker", line_total: "$2,790" },
        { name: "Michelada", line_total: "$0" },
        { name: "Schop 500cc Cristal", line_total: "$2,790" },
        { name: "Schop Promo Cristal", line_total: "$1,990" },
        { name: "Schop Becker Promo", qty: "x 2", line_total: "$3,980" },
        { name: "Chelada", qty: "x 2", line_total: "$0" },
      ],
      subtotal: "$26,670",
      tip_percent: "10%",
      tip_amount: "$2,670",
      total: "$29,337.=",
    });
    expect(n.items).toHaveLength(8);
    expect(n).toMatchObject({ total: 26670, computed: 26670, tip_amount: 2670, tip_pct: 10, ok: false });
    expect(n.issues.map((i) => i.code)).toContain("total_mismatch");
  });

  it("boleta con descuento 40% y propina sobre subtotal bruto (marca diferencia de propina por revisar)", () => {
    const n = normalize({
      items: [
        { name: "ANNAPURNA", line_total: "9.900" },
        { name: "+PAN BRIOCHE", line_total: "0" },
        { name: "COCA COLA ORIGINAL 35", line_total: "2.700" },
        { name: "K2 Tropera", line_total: "9.900" },
        { name: "COCA COLA ORIGINAL 35", line_total: "2.700" },
        { name: "COCA COLA ORIGINAL 35", line_total: "2.700" },
        { name: "ANNAPURNA", line_total: "9.900" },
        { name: "CLASSIC LABEL", line_total: "12.900" },
        { name: "COCA COLA ORIGINAL 35", line_total: "2.700" },
        { name: "KETCHUP", line_total: "0" },
      ],
      discounts: [{ name: "Descuento 40%", amount: "-21.360" }],
      subtotal: "53.400",
      tip_amount: "5.340",
      total: "37.380",
    });
    expect(n.items).toHaveLength(8);
    expect(n).toMatchObject({
      subtotal: 53400,
      discount_total: -21360,
      computed: 32040,
      total: 32040,
      tip_amount: 5340,
      tip_pct: 17,
      ok: false,
    });
    expect(n.issues.map((i) => i.code)).toContain("tip_mismatch");
  });
});
