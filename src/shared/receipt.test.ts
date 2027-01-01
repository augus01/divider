import { describe, expect, it } from "vitest";
import { normalize, parseAmount, parseQtyInfo } from "./receipt.ts";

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

describe("parseAmount y formatos chilenos", () => {
  it.each([
    ["$ 12.990", 12990],
    ["$5,580", 5580],
    ["$29,337.=", 29337],
    ["10.980 D", 10980],
    ["-21.360", -21360],
    ["(3.000)", -3000],
    ["$1", 1],
    ["$3490", 3490],
  ])("lee %j como %d", (raw, expected) => {
    expect(parseAmount(raw)).toBe(expected);
  });
});

describe("parseQtyInfo", () => {
  it("interpreta cantidades enteras, pares cantidad×precio, IKEA, c/u y pesos sin adivinar", () => {
    expect(parseQtyInfo("")).toEqual({ qty: 1, unitFromQty: null, valid: true });
    expect(parseQtyInfo("2")).toEqual({ qty: 2, unitFromQty: null, valid: true });
    expect(parseQtyInfo("x 2")).toEqual({ qty: 2, unitFromQty: null, valid: true });
    expect(parseQtyInfo("x 2 $5,580")).toEqual({ qty: 2, unitFromQty: null, valid: true });
    expect(parseQtyInfo("3 uds.")).toEqual({ qty: 3, unitFromQty: null, valid: true });
    expect(parseQtyInfo("2X1.490")).toEqual({ qty: 2, unitFromQty: 1490, valid: true });
    expect(parseQtyInfo("2 X $1.000")).toEqual({ qty: 2, unitFromQty: 1000, valid: true });
    expect(parseQtyInfo("3 pc @ 8.490")).toEqual({ qty: 3, unitFromQty: 8490, valid: true });
    expect(parseQtyInfo("1x3490c/u")).toEqual({ qty: 1, unitFromQty: 3490, valid: true });
    expect(parseQtyInfo("x 0.764 KG")).toEqual({ qty: 1, unitFromQty: null, valid: true });
    expect(parseQtyInfo("0,256 KG X $9.160")).toEqual({ qty: 1, unitFromQty: null, valid: true });
    expect(parseQtyInfo("0.764")).toEqual({ qty: 1, unitFromQty: null, valid: true });
    expect(parseQtyInfo("99999")).toEqual({ qty: 1, unitFromQty: null, valid: false });
    expect(parseQtyInfo("abc")).toEqual({ qty: 1, unitFromQty: null, valid: false });
  });
});

describe("normalize tip (propina exacta y porcentual)", () => {
  const items = [{ name: "Pizza", line_total: "8.000" }, { name: "Jugo", line_total: "2.000" }];

  it("sin propina o en cero deja tip_pct=0 y tip_fixed=null", () => {
    expect(normalize({ items, total: "10.000" })).toMatchObject({ tip_pct: 0, tip_fixed: null, tip_amount: 0, computed: 10000, ok: true });
    expect(normalize({ items, tip_suggested: "$ 0", total: "10.000" })).toMatchObject({ tip_pct: 0, tip_fixed: null, tip_amount: 0, ok: true });
  });

  it("toma directamente el monto sugerido impreso sin aproximarlo a porcentaje", () => {
    expect(normalize({ items, tip_suggested: "1.000", total: "10.000" }))
      .toMatchObject({ tip_fixed: 1000, tip_amount: 1000, tip_pct: 0, computed: 10000, ok: true });
    expect(normalize({ items, tip_suggested: "10% $1.000", total: "10.000" }))
      .toMatchObject({ tip_fixed: 1000, tip_amount: 1000, tip_pct: 0, ok: true });
    expect(normalize({ items, tip_suggested: "1.500", total: "11.500" }))
      .toMatchObject({ tip_fixed: 1500, tip_amount: 1500, tip_pct: 0, total: 10000, ok: true });
  });

  it("conserva el porcentaje cuando la boleta solo imprime porcentaje sin monto", () => {
    expect(normalize({ items, tip_suggested: "10%", total: "10.000" }))
      .toMatchObject({ tip_fixed: null, tip_pct: 10, tip_amount: 1000, total: 10000, ok: true });
    expect(normalize({ items, tip_suggested: "10%", total: "11.000" }))
      .toMatchObject({ tip_fixed: null, tip_pct: 10, tip_amount: 1000, total: 10000, ok: true });
  });

  it("no concatena números en formato Fudo sin signo % (PROPINA SUGERIDA 10 $1.699)", () => {
    const fudo = normalize({
      items: [{ name: "PICADA", qty: "1", line_total: "$16.990" }],
      subtotal: "$16.990",
      tip_suggested: "PROPINA SUGERIDA 10 $1.699",
      total: "$18.689",
    });
    expect(fudo).toMatchObject({ total: 16990, tip_fixed: 1699, tip_amount: 1699, tip_pct: 0, ok: true });
  });

  it("una propina leída como descuento o ítem no descuenta ni se cobra dos veces", () => {
    const n = normalize({ items, discounts: [{ name: "Propina sugerida", amount: "-10" }], tip_suggested: "10%", total: "11.000" });
    expect(n).toMatchObject({ tip_pct: 10, tip_fixed: null, total: 10000, computed: 10000, discount_total: 0, discounts: [], ok: true });
    expect(normalize({ items, discounts: [{ name: "Propina sugerida 10%", amount: "10" }], total: "11.000" }))
      .toMatchObject({ tip_pct: 10, tip_fixed: null, total: 10000, computed: 10000, ok: true });
    const withTip = [...items, { name: "Propina 10%", line_total: "1.000" }];
    expect(normalize({ items: withTip, tip_amount: "1.000", total: "11.000" }))
      .toMatchObject({ tip_fixed: 1000, tip_pct: 0, total: 10000, ok: true });
    expect(normalize({ items: withTip, total: "11.000" }).items).toHaveLength(2);
  });

  it("un total mayor sin propina a la vista no se toma por propina", () => {
    expect(normalize({ items, total: "11.000" })).toMatchObject({ tip_pct: 0, tip_fixed: null, total: 11000, ok: false });
  });
});

describe("normalize amount limit", () => {
  it("trata como no leído un monto sobre 100.000.000", () => {
    const n = normalize({
      items: [
        { name: "Pizza", line_total: "8000" },
        { name: "Mal leído", line_total: "65000000000000" },
        { name: "Vino", qty: "99999", unit_price: "9000", line_total: "" },
      ],
      total: "65000000000000",
    });
    expect(n.items.map((it) => it.name)).toEqual(["Pizza", "Vino"]);
    expect(n.items[1]).toMatchObject({ qty: 1, line_total: 9000, needs_review: true });
    expect(n.total).toBeNull();
    expect(n.issues.map((i) => i.code)).toContain("unreadable_item");
  });
});

describe("normalize cálculos en código, filtros y marcas por revisar", () => {
  it("calcula el total de línea cuando falta, infiere qty y marca si qty × unit_price no coincide", () => {
    const calc = normalize({
      items: [{ name: "Hielo cubos", qty: "2", unit_price: "1.490", line_total: "" }],
      total: "2.980",
    });
    expect(calc.items[0]).toMatchObject({ qty: 2, unit_price: 1490, line_total: 2980, needs_review: false });
    expect(calc.ok).toBe(true);

    const inferred = normalize({
      items: [{ name: "PEPPERONI", unit_price: "6.490", line_total: "19.470" }],
      total: "19.470",
    });
    expect(inferred.items[0]).toMatchObject({ qty: 3, unit_price: 6490, line_total: 19470, needs_review: false });
    expect(inferred.ok).toBe(true);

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

  it("protege contra Monto Neto en total, filtra pagos/IVA/puntos y deduplica descuentos resumen", () => {
    const netProtected = normalize({
      items: [{ name: "2X750 PROTTZOSFRUT", line_total: "$ 1.500" }, { name: "6 CERV 5G 330CC", line_total: "$ 5.490" }],
      tax_net: "5.874",
      tax_iva: "1.116",
      total: "5.874",
    });
    expect(netProtected).toMatchObject({ total: 6990, ok: true });
    expect(netProtected.items[0]).toMatchObject({ name: "PROTTZOSFRUT", qty: 2, unit_price: 750 });
    expect(netProtected.items[1]).toMatchObject({ name: "6 CERV 5G 330CC", qty: 1 });

    const filtered = normalize({
      items: [
        { name: "Albóndigas", qty: "2 pc @ 5.490", line_total: "10.980 D" },
        { name: "IVA 19%", line_total: "1.753" },
        { name: "ACUMULACION MI CLUB", line_total: "$ 958" },
        { name: "Total/Comensal", line_total: "$5.490" },
      ],
      discounts: [
        { name: "Customer", amount: "-2" },
        { name: "Descuento de Client", amount: "-2" },
        { name: "T. Credito 9021", amount: "-10.978" },
      ],
      discounts_summary: "-2",
      total: "10.978",
    });
    expect(filtered.items).toHaveLength(1);
    expect(filtered.discounts).toEqual([{ name: "Customer", amount: -2 }]);
    expect(filtered).toMatchObject({ total: 10978, ok: true });
  });
});

describe("conjunto de referencia: 15 boletas chilenas reales", () => {
  it("1. Líder Express (7019932e): peso KG, 2Xprecio, descuento RF e IVA", () => {
    const n = normalize({
      merchant: "Lider Express",
      items: [
        { name: "CT LINAZA JI", line_total: "$ 2.650" },
        { name: "CHAMPINON BA", line_total: "$ 1.000" },
        { name: "MANT.LID.250", line_total: "$ 2.890" },
        { name: "ORLY MENTA", line_total: "$ 1.000" },
        { name: "PLATANO", qty: "x 0.825 KG", line_total: "$ 825" },
        { name: "Q FRESCO 450", line_total: "$ 2.590" },
        { name: "M.HUESI LIGH", line_total: "$ 1.490" },
        { name: "YOGHURT BOLS", line_total: "$ 1.790" },
        { name: "ARROLLADO", line_total: "$ 1.000" },
        { name: "PROTTZOSFRUT", qty: "2X750", line_total: "$ 1.500" },
        { name: "PROTEIN ARAN", line_total: "$ 750" },
        { name: "CREMA 200ML", line_total: "$ 1.390" },
        { name: "QUESITO", qty: "2X320", line_total: "$ 640" },
        { name: "RF Lleve N x $", line_total: "-130" },
      ],
      subtotal: "19.385",
      tax_net: "16.290",
      tax_iva: "3.095",
      total: "19.385",
    });
    expect(n).toMatchObject({ total: 19385, discount_total: -130, tip_fixed: null, tip_pct: 0, ok: true });
    expect(n.items.find((i) => i.name === "PLATANO")?.qty).toBe(1);
    expect(n.items.find((i) => i.name === "PROTTZOSFRUT")).toMatchObject({ qty: 2, unit_price: 750, line_total: 1500 });
  });

  it("2. IKEA (IMG_0152): pc @ precio, sufijo D, descuento inline + resumen y pago negativo", () => {
    const n = normalize({
      merchant: "IKEA",
      items: [
        { name: "Albóndigas suecas", qty: "2 pc @ 5.490", line_total: "10.980 D" },
        { name: "Menu niños albondiga pc", line_total: "3.990 D" },
        { name: "Coca cola zero lata pc", line_total: "1.490 D" },
        { name: "Sprite zero lata 350 pc", line_total: "1.490 D" },
        { name: "Agua purificada con pc", line_total: "890 D" },
      ],
      discounts: [
        { name: "Customer", amount: "-2" },
        { name: "Descuento de Client", amount: "-2" },
        { name: "T. Credito 9021", amount: "-18.838" },
      ],
      subtotal: "18.840",
      tax_net: "15.830",
      tax_iva: "3.008",
      total: "18.838",
    });
    expect(n).toMatchObject({ total: 18838, discount_total: -2, ok: true });
    expect(n.items[0]).toMatchObject({ qty: 2, unit_price: 5490, line_total: 10980 });
  });

  it("3 y 4. Consumo Salida 29 (IMG_0645 / IMG_0646): líneas $0, ítems repetidos y TOTAL tapado", () => {
    const n = normalize({
      items: [
        { name: "CLASSIC LABEL", line_total: "12.900" },
        { name: "COCA COLA ORIGINAL 35", line_total: "2.700" },
        { name: "TROPERITA CHEDDAR TOC", line_total: "10.200" },
        { name: "+PAN BRIOCHE", line_total: "0" },
        { name: "COCA COLA ORIGINAL 35", line_total: "2.700" },
        { name: "K2 Tropera", line_total: "9.900" },
        { name: "JUGO DE MANGO", line_total: "4.100" },
        { name: "TROPERITA", line_total: "8.900" },
        { name: "COCA COLA ORIGINAL 35", line_total: "2.700" },
        { name: "TROPERITA", line_total: "8.900" },
        { name: "COCA COLA ORIGINAL 35", line_total: "2.700" },
        { name: "TROPERITA CHEDDAR TOC", line_total: "10.200" },
        { name: "COCA COLA ORIGINAL 35", line_total: "2.700" },
        { name: "TIRAMISU", line_total: "4.900" },
      ],
      subtotal: "83.500",
      tip_amount: "8.350",
      total: "",
    });
    expect(n).toMatchObject({ total: 83500, tip_fixed: 8350, tip_amount: 8350, tip_pct: 0, ok: true });
    expect(n.items).toHaveLength(13);
  });

  it("5. Consumo Salida 17 (IMG_0783): descuento 40% y propina exacta sobre subtotal bruto sin aproximación porcentual", () => {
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
      tip_fixed: 5340,
      tip_pct: 0,
      issues: [],
      ok: true,
    });
  });

  it("6 y 7. El Rey de las Micheladas (IMG_0876 / IMG_0877): columna Uds., 10,00 % y doble total", () => {
    const n = normalize({
      merchant: "EL REY DE LAS MICHELADAS PROVIDENCIA",
      items: [
        { name: "CRISTAL 500CC c. CHELADA", qty: "2", line_total: "$5.980" },
        { name: "CRISTAL 500CC c. MEXICANA", qty: "3", line_total: "$8.970" },
        { name: "MO XL BACARDI COCON c. Mango", qty: "1", line_total: "$5.990" },
        { name: "MO XL BACARDI COCON c. Clasico", qty: "1", line_total: "$5.990" },
      ],
      total_without_tip: "$26.930",
      tip_percent: "10,00 %",
      tip_amount: "$2.693",
      total: "$29.623",
    });
    expect(n).toMatchObject({ total: 26930, computed: 26930, tip_amount: 2693, tip_fixed: 2693, tip_pct: 0, ok: true, issues: [] });
  });

  it("8. El Rey de las Micheladas Pío Nono (IMG_0996): cortesías $0 y cantidades multilínea", () => {
    const n = normalize({
      merchant: "EL REY DE LAS MICHELADAS PIO NONO",
      items: [
        { name: "CRISTAL 500CC c. CHELADA", qty: "3", line_total: "$8.970" },
        { name: "SCHOP CRISTAL CUMPLEA S", qty: "1", line_total: "$0" },
        { name: "COMPLETO CUMPLEA S", qty: "1", line_total: "$0" },
        { name: "ROYAL 500CC c. MICHELADA", qty: "1", line_total: "$3.490" },
        { name: "ROYAL 500CC c. MEXICANA", qty: "4", line_total: "$13.960" },
        { name: "MO NORMAL BACARDI COCONUT c. Maracuya", qty: "3", line_total: "$13.470" },
        { name: "MO NORMAL BACARDI COCONUT c. Clasico", qty: "1", line_total: "$4.490" },
        { name: "MO XL BACARDI COCONUT c. Clasico", qty: "1", line_total: "$5.990" },
        { name: "MO XL BACARDI COCONUT c. Mango", qty: "1", line_total: "$5.990" },
      ],
      total_without_tip: "$56.360",
      tip_percent: "10,00 %",
      tip_amount: "$5.636",
      total: "$61.996",
    });
    expect(n).toMatchObject({ total: 56360, tip_fixed: 5636, tip_pct: 0, ok: true });
    expect(n.items.map((i) => i.qty)).toEqual([3, 1, 4, 3, 1, 1, 1]);
  });

  it("9 y 10. IKEA (IMG_1094 y IMG_3034 COPIA): pc @ precio, resumen descuentos y redondeo de caja <= $5", () => {
    const ikea1 = normalize({
      merchant: "IKEA",
      items: [
        { name: "Plato de carne mecha pc", line_total: "8.491 D" },
        { name: "Pollo asado con papa pc", line_total: "6.590 D" },
        { name: "Plato de filete de s", qty: "3 pc @ 8.490", line_total: "25.471 D" },
        { name: "Ensalada de salmon pc", line_total: "5.990 D" },
        { name: "Coca cola zero lata", qty: "2 pc @ 1.490", line_total: "2.980 D" },
        { name: "Agua purificada con pc", line_total: "890 D" },
        { name: "Crema del día gr", line_total: "1.990 D" },
        { name: "Pan Amasado", qty: "2 pc @ 390", line_total: "780 D" },
        { name: "Helado Vainilla", qty: "3 pc @ 490", line_total: "1.470 D" },
      ],
      discounts: [{ name: "Customer", amount: "-1" }, { name: "Customer", amount: "-3" }],
      discounts_summary: "-4",
      subtotal: "54.650",
      tax_net: "45.919",
      tax_iva: "8.727",
      total: "54.646",
    });
    expect(ikea1).toMatchObject({ total: 54646, discount_total: -4, tip_fixed: null, tip_pct: 0 });
    expect(Math.abs(ikea1.computed - (ikea1.total ?? 0))).toBeLessThanOrEqual(5);
    expect(ikea1.items.map((i) => i.qty)).toEqual([1, 1, 3, 1, 2, 1, 1, 2, 3]);

    const ikea2 = normalize({
      merchant: "IKEA",
      items: [{ name: "Rollito de canela", qty: "3 pc @ 690", line_total: "2.071 D" }],
      discounts: [{ name: "FOOD - Rollito de c", amount: "-690" }],
      subtotal: "2.070",
      tax_net: "1.159",
      tax_iva: "221",
      total: "1.380",
    });
    expect(ikea2).toMatchObject({ total: 1380, discount_total: -690 });
    expect(ikea2.items[0].qty).toBe(3);
    expect(Math.abs(ikea2.computed - (ikea2.total ?? 0))).toBeLessThanOrEqual(5);
  });

  it("11. Líder Buin (IMG_3512): boleta larga con 2Xprecio, peso KG, envases y descuentos RF", () => {
    const n = normalize({
      merchant: "Lider Buin",
      items: [
        { name: "ELITE 45MX4", line_total: "$ 3.000" },
        { name: "FRUTERA BLA", line_total: "$ 3.990" },
        { name: "BIDON SG20LT", line_total: "$ 6.590" },
        { name: "6 CERV 5G 330CC", line_total: "$ 5.490" },
        { name: "HIELO CUBOS", qty: "2X1.490", line_total: "$ 2.980" },
        { name: "COCA COLA 2L", line_total: "$ 2.000" },
        { name: "PAN CHOCOSIT", qty: "x 0.764 KG", line_total: "$ 2.284" },
        { name: "ZBAN.MENTA M", line_total: "$ 990" },
        { name: "CESTA METAL", line_total: "$ 3.990" },
        { name: "TO SAB LIMA", line_total: "$ 10.990" },
        { name: "TOALLA NSPA", line_total: "$ 4.990" },
        { name: "TOALLA NSPA", line_total: "$ 14.990" },
        { name: "MES PLEG NAT", line_total: "$ 14.990" },
        { name: "JARRO PITCH", line_total: "$ 1.500" },
        { name: "BAJADA", qty: "2X2.990", line_total: "$ 5.980" },
        { name: "LIMONES MALL", qty: "2X1.590", line_total: "$ 3.180" },
        { name: "GANCHO MET", line_total: "$ 990" },
        { name: "PILAS ALC AA", line_total: "$ 5.590" },
        { name: "TOLDO 3X3 BL", line_total: "$ 10.000" },
        { name: "PARRILLA", line_total: "$ 30.000" },
      ],
      discounts: [
        { name: "RF Precio Antes Ahora", amount: "-4.400" },
        { name: "RF Precio Antes Ahora", amount: "-2.000" },
        { name: "RF Precio Antes Ahora", amount: "-6.000" },
        { name: "RF Lleve N x $", amount: "-1.180" },
        { name: "RF Precio Antes Ahora", amount: "-1.400" },
      ],
      subtotal: "119.534",
      tax_net: "100.449",
      tax_iva: "19.085",
      total: "119.534",
    });
    expect(n).toMatchObject({ total: 119534, discount_total: -14980, ok: true });
    expect(n.items.find((i) => i.name === "PAN CHOCOSIT")?.qty).toBe(1);
    expect(n.items.find((i) => i.name === "HIELO CUBOS")?.qty).toBe(2);
  });

  it("12. El Rey POS antiguo (IMG_3817): propina redondeada a decena con $3 de diferencia", () => {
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
    expect(n).toMatchObject({ total: 26670, computed: 26670, tip_amount: 2670, tip_fixed: 2670, tip_pct: 0, ok: false });
    expect(n.issues.map((i) => i.code)).toContain("total_mismatch");
  });

  it("13. Papa John's (IMG_7698): 1x3490c/u, ítem de $1, IVA y propina 10% al pie bajo timbre SII", () => {
    const n = normalize({
      merchant: "PJ CHILE SPA",
      items: [
        { name: "Coca Cola 1.5 Lt", qty: "1x3490c/u", line_total: "$3490" },
        { name: "Palitos Queso y Tocino", qty: "1x8990c/u", line_total: "$8990" },
        { name: "Palito Parmesano", qty: "1x1c/u", line_total: "$1" },
      ],
      tax_net: "$10488",
      tax_iva: "$1993",
      tip_percent: "10%",
      total: "$12481",
    });
    expect(n).toMatchObject({ total: 12481, tip_fixed: null, tip_pct: 10, ok: true });
    expect(n.items[2]).toMatchObject({ name: "Palito Parmesano", qty: 1, line_total: 1 });
  });

  it("14. Under Pizza (IMG_8511): un solo ítem CANT 3, PRECIO 6.490, VALOR 19.470 e IVA", () => {
    const n = normalize({
      merchant: "UNDER PIZZA",
      items: [{ name: "PEPPERONI", qty: "3", unit_price: "6.490", line_total: "19.470" }],
      tax_iva: "$ 3.109",
      total: "$ 19.470",
    });
    expect(n).toMatchObject({ total: 19470, tip_fixed: null, tip_pct: 0, ok: true });
    expect(n.items[0]).toMatchObject({ name: "PEPPERONI", qty: 3, unit_price: 6490, line_total: 19470, needs_review: false });
  });

  it("15. Cencosud / Santa Isabel (IMG_9853): peso encima, 2 X $1.000, descuentos + resumen e IVA", () => {
    const n = normalize({
      merchant: "CENCOSUD RETAIL S.A.",
      items: [
        { name: "PAPAS FR LAYS", line_total: "2.430" },
        { name: "LECHE DESC 1L", line_total: "1.400" },
        { name: "BOLSA REUTILIZABLE", line_total: "1.070" },
        { name: "SNACK DORI QUES200", line_total: "1.990" },
        { name: "BEBIDA ENER 473CC", line_total: "1.850" },
        { name: "JAM ACARAME WINTER", qty: "0,256 KG X $9.160", line_total: "2.345" },
        { name: "QUESO COLUN", qty: "0,318 KG X $9.560", line_total: "3.040" },
        { name: "VASO BICOLOR 500", line_total: "2.090" },
        { name: "GALLETA BIPACK VAI", qty: "2 X $1.000", line_total: "2.000" },
        { name: "BEBIDA THREE PK 3L", line_total: "6.290" },
      ],
      discounts: [
        { name: "OFERTA SEMANA", amount: "-840" },
        { name: "SANTAS OFERTAS", amount: "-300" },
        { name: "SANTAS OFERTAS", amount: "-240" },
        { name: "OFERTA SEMANA", amount: "-836" },
      ],
      discounts_summary: "2.216",
      subtotal: "24.505",
      tax_net: "18.732",
      tax_iva: "3.557",
      total: "22.289",
    });
    expect(n).toMatchObject({ total: 22289, discount_total: -2216, tip_fixed: null, tip_pct: 0, ok: true });
    expect(n.items.find((i) => i.name === "JAM ACARAME WINTER")?.qty).toBe(1);
    expect(n.items.find((i) => i.name === "GALLETA BIPACK VAI")).toMatchObject({ qty: 2, unit_price: 1000, line_total: 2000 });
  });
});

describe("regresiones reales de Amazon Nova Pro (capturas en producción)", () => {
  it("separa 'x 2 $5,580' y 'x 2 $0' cuando Nova Pro deja la cantidad dentro de line_total (IMG_3817)", () => {
    const n = normalize({
      merchant: "EL REY DE LA MICHELADAS",
      items: [
        { name: "Vodka Eristof", qty: "", line_total: "x 2 $5,580" },
        { name: "Agranda A Xl", qty: "", line_total: "x 2 $1,980" },
        { name: "Chirimoya Alegre", qty: "", line_total: "x 2 $0" },
        { name: "Tequila Sombrero Negro", qty: "", line_total: "x 2 $5,580" },
        { name: "Agranda A Xl", qty: "", line_total: "x 2 $1,980" },
        { name: "Schop 500cc Becker", qty: "", line_total: "$2,790" },
        { name: "Schop 500cc Cristal", qty: "", line_total: "$2,790" },
        { name: "Schop Promo Cristal", qty: "", line_total: "$1,990" },
        { name: "Schop Becker Promo", qty: "", line_total: "x 2 $3,980" },
        { name: "Chelada", qty: "", line_total: "x 2 $0" },
      ],
      subtotal: "$26,670",
      tip_percent: "10%",
      tip_amount: "$2,670",
      total: "$29,337.=",
    });
    expect(n.items).toHaveLength(8);
    expect(n.items.map((i) => [i.name, i.qty, i.line_total])).toEqual([
      ["Vodka Eristof", 2, 5580],
      ["Agranda A Xl", 2, 1980],
      ["Tequila Sombrero Negro", 2, 5580],
      ["Agranda A Xl", 2, 1980],
      ["Schop 500cc Becker", 1, 2790],
      ["Schop 500cc Cristal", 1, 2790],
      ["Schop Promo Cristal", 1, 1990],
      ["Schop Becker Promo", 2, 3980],
    ]);
    expect(n).toMatchObject({ computed: 26670, total: 26670, tip_fixed: 2670, tip_pct: 0 });
  });

  it("no convierte la propina en descuento si Nova Pro la duplica en discounts_summary (IMG_0876)", () => {
    const n = normalize({
      merchant: "EL REY DE LAS MICHELADAS PROVIDENCIA",
      items: [
        { name: "CRISTAL 500CC C. CHELA", qty: "2", line_total: "$5.980" },
        { name: "CRISTAL 500CC C. MEXICANA", qty: "3", line_total: "$8.970" },
        { name: "MO XL BACARDI COCON C. Mango", qty: "1", line_total: "$5.990" },
        { name: "MO XL BACARDI COCON C. Clasico", qty: "1", line_total: "$5.990" },
      ],
      discounts_summary: "$2.693",
      total_without_tip: "$26.930",
      tip_percent: "10,00 %",
      tip_amount: "$2.693",
      total: "$29.623",
    });
    expect(n.discounts).toEqual([]);
    expect(n).toMatchObject({ discount_total: 0, total: 26930, computed: 26930, tip_fixed: 2693, ok: true });
  });

  it("reconstruye Uds. pegado al nombre y une líneas de modificador c. separadas (IMG_0996)", () => {
    const n = normalize({
      merchant: "EL REY DE LAS MICHELADAS PIO NONO",
      items: [
        { name: "3 CRISTAL 500CC", qty: "", line_total: "" },
        { name: "C. CHELADA", qty: "", line_total: "$8.970" },
        { name: "1 ROYAL 500CC", qty: "", line_total: "$3.490" },
        { name: "C. MICHELADA", qty: "", line_total: "" },
        { name: "4 ROYAL 500CC", qty: "", line_total: "$13.960" },
        { name: "C. MEXICANA", qty: "", line_total: "" },
        { name: "3 MO NORMAL BACARDI COCONUT", qty: "", line_total: "$13.470" },
        { name: "C. MARACUYA", qty: "", line_total: "" },
      ],
      total_without_tip: "$39.890",
      tip_amount: "$3.989",
      total: "$43.879",
    });
    expect(n.items.map((i) => [i.qty, i.name, i.line_total, i.needs_review])).toEqual([
      [3, "CRISTAL 500CC C. CHELADA", 8970, false],
      [1, "ROYAL 500CC C. MICHELADA", 3490, false],
      [4, "ROYAL 500CC C. MEXICANA", 13960, false],
      [3, "MO NORMAL BACARDI COCONUT C. MARACUYA", 13470, false],
    ]);
    expect(n).toMatchObject({ total: 39890, computed: 39890, tip_fixed: 3989, ok: true });
  });

  it("descarta líneas de código (N° de Item, CODIGO), peso suelto (KG) y sublíneas pc @, y limpia códigos de barra del nombre", () => {
    const ikea = normalize({
      merchant: "IKEA",
      items: [
        { name: "N° de Item: 598000039", qty: "1", line_total: "" },
        { name: "Pollo asado con papa pc", qty: "1", line_total: "$6.590" },
        { name: "N° de Item: 598000281", qty: "1", line_total: "" },
        { name: "Ensalada de salmón pc", qty: "1", line_total: "$5.990" },
        { name: "Coca cola zero lata", qty: "", line_total: "$2.980" },
        { name: "2 pc @ 1.490", qty: "", line_total: "" },
        { name: "Tpc lata de 1.490", qty: "2", line_total: "" },
        { name: "N° de Item: 789000120", qty: "1", line_total: "" },
        { name: "Agua purificada con pc", qty: "1", line_total: "$890" },
      ],
      total: "16.450",
    });
    expect(ikea.items.map((i) => [i.qty, i.name, i.line_total, i.needs_review])).toEqual([
      [1, "Pollo asado con papa pc", 6590, false],
      [1, "Ensalada de salmón pc", 5990, false],
      [2, "Coca cola zero lata", 2980, false],
      [1, "Agua purificada con pc", 890, false],
    ]);
    expect(ikea.ok).toBe(true);

    const lider = normalize({
      merchant: "Lider",
      items: [
        { name: "CODIGO: 7803620000084", qty: "1", line_total: "" },
        { name: "HIELO CUBOS", qty: "2", line_total: "$2.980" },
        { name: "2038310000005 PAN CHOCOSIT", qty: "1", line_total: "$2.284" },
        { name: "KG", qty: "1", line_total: "" },
        { name: "7804601610223 ZBAM.MENTA M.", qty: "1", line_total: "$990" },
        { name: "0400051036018 CESTA METAL", qty: "1", line_total: "$3.990" },
      ],
      total: "10.244",
    });
    expect(lider.items.map((i) => [i.qty, i.name, i.line_total, i.needs_review])).toEqual([
      [2, "HIELO CUBOS", 2980, false],
      [1, "PAN CHOCOSIT", 2284, false],
      [1, "ZBAM.MENTA M.", 990, false],
      [1, "CESTA METAL", 3990, false],
    ]);
    expect(lider.ok).toBe(true);
  });
});
