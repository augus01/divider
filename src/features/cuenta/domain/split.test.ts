import { describe, it, expect } from "vitest";
import { computeSplit, closingAmounts, receiptTip, settleUp } from "./split";
import type { Item, Member, Receipt } from "./types";

const m = (u: string): Member => ({ bill_id: "b", user_id: u, name: u, is_host: u === "a" });
const it_ = (id: string, total: number, kind: Item["kind"] = "item"): Item =>
  ({ id, bill_id: "b", receipt_id: "r", kind, name: id, qty: 1, unit_price: null, line_total: total, position: 0 });
const receipt = (total: number | null, extra: Partial<Receipt> = {}): Receipt =>
  ({ id: "r", bill_id: "b", status: "open", split_mode: "items", merchant: null, total, tip_pct: 0, parse_ok: null, ...extra });
const claim = (item_id: string, user_id: string) => ({ item_id, user_id, bill_id: "b", shares: 1 });

describe("computeSplit", () => {
  it("reparte el total de la línea y asigna el resto igual aunque cambie el orden de los reclamos", () => {
    const items = [{ ...it_("pizza", 8000), qty: 2 }];
    const claims = ["c", "a", "b"].map((u) => claim("pizza", u));
    const members = ["a", "b", "c"].map(m);
    const s = computeSplit(items, claims, members, [receipt(8000)]);
    expect(s.byItem.pizza.map((part) => part.amount).sort()).toEqual([2666, 2667, 2667]);
    // El peso sobrante del ítem lo lleva la misma persona que en el monto final.
    expect(Object.fromEntries(s.byItem.pizza.map((part) => [part.userId, part.amount]))).toEqual(s.owed);
    expect(Object.values(s.owed).sort()).toEqual([2666, 2667, 2667]);
    expect(s.assigned).toBe(8000);
    expect(computeSplit(items, [...claims].reverse(), members, [receipt(8000)])).toEqual(s);
  });

  it("ignora reclamos ajenos y mantiene el orden de los ítems y los reclamos del mismo usuario", () => {
    const items = [it_("z", 5), it_("x", 1), it_("d", -1, "discount"), it_("y", 3)];
    const claims = [
      claim("x", "b"), claim("z", "b"), claim("y", "outsider"), claim("d", "a"),
      claim("x", "a"), { ...claim("z", "b"), shares: 2 }, claim("z", "a"), claim("other", "b"),
    ];
    const s = computeSplit(items, claims, [m("b"), m("a")], [receipt(null)]);

    expect(Object.keys(s.byItem)).toEqual(["z", "x"]);
    expect(s).toEqual({
      owed: { b: 4, a: 1 },
      tips: { b: 0, a: 0 },
      lines: {
        b: [{ name: "z", fraction: 1 / 4 }, { name: "z", fraction: 1 / 2 }, { name: "x", fraction: 1 / 2 }],
        a: [{ name: "z", fraction: 1 / 4 }, { name: "x", fraction: 1 / 2 }],
      },
      byItem: {
        z: [
          { userId: "a", amount: 1, fraction: 1 / 4, shares: 1 },
          { userId: "b", amount: 1, fraction: 1 / 4, shares: 1 },
          { userId: "b", amount: 3, fraction: 1 / 2, shares: 2 },
        ],
        x: [{ userId: "a", amount: 0, fraction: 1 / 2, shares: 1 }, { userId: "b", amount: 1, fraction: 1 / 2, shares: 1 }],
      },
      remainingByItem: { z: 0, x: 0, y: 1 },
      tableTotal: 8,
      assigned: 5,
      missing: 3,
      itemCount: 3,
      done: false,
      ownedCount: 2,
    });
  });

  it("suma por persona lo mismo en los ítems que en su monto, también con varios ítems compartidos", () => {
    const members = ["a", "b", "c"].map(m);
    for (const prices of [[1000], [100, 100, 100], [1000, 500, 250, 100], [7, 11, 13, 17, 19]]) {
      const items = prices.map((price, i) => it_(`i${i}`, price));
      const claims = items.flatMap((item) => members.map(({ user_id }) => claim(item.id, user_id)));
      const s = computeSplit(items, claims, members, [receipt(prices.reduce((a, b) => a + b, 0))]);
      const sums: Record<string, number> = { a: 0, b: 0, c: 0 };
      for (const parts of Object.values(s.byItem)) for (const part of parts) sums[part.userId] += part.amount;
      expect(sums).toEqual(s.owed);
    }
  });

  it("reparte igual aunque cambie el orden de los miembros", () => {
    const items = [it_("x", 1), it_("y", 1), it_("d", -1, "discount")];
    const claims = [claim("x", "a"), claim("y", "b")];
    const s = computeSplit(items, claims, [m("b"), m("a")], [receipt(null)]);
    expect(Object.values(s.owed).sort()).toEqual([0, 1]);
    expect(computeSplit(items, claims, [m("a"), m("b")], [receipt(null)]).owed).toEqual({ a: s.owed.a, b: s.owed.b });
  });

  it("en un ítem con cantidad 2, tomar 1 unidad cobra la mitad y deja 1 unidad pendiente hasta completarla", () => {
    const cappuccino: Item = { ...it_("cap", 5000), name: "Cappuccino", qty: 2, unit_price: 2500 };
    const members = [m("a"), m("b")];

    const partial = computeSplit([cappuccino], [claim("cap", "a")], members, [receipt(5000)]);
    expect(partial.owed).toEqual({ a: 2500, b: 0 });
    expect(partial.assigned).toBe(2500);
    expect(partial.missing).toBe(2500);
    expect(partial.ownedCount).toBe(0);
    expect(partial.done).toBe(false);
    expect(partial.remainingByItem).toEqual({ cap: 1 });
    expect(partial.byItem.cap).toEqual([{ userId: "a", amount: 2500, fraction: 0.5, shares: 1 }]);
    expect(partial.lines.a).toEqual([{ name: "Cappuccino", fraction: 0.5, units: 1 }]);

    const complete = computeSplit([cappuccino], [claim("cap", "a"), claim("cap", "b")], members, [receipt(5000)]);
    expect(complete.owed).toEqual({ a: 2500, b: 2500 });
    expect(complete.missing).toBe(0);
    expect(complete.ownedCount).toBe(1);
    expect(complete.done).toBe(true);
    expect(complete.remainingByItem).toEqual({ cap: 0 });

    const twoUnits = computeSplit([cappuccino], [{ ...claim("cap", "a"), shares: 2 }], members, [receipt(5000)]);
    expect(twoUnits.owed).toEqual({ a: 5000, b: 0 });
    expect(twoUnits.done).toBe(true);
    expect(twoUnits.remainingByItem).toEqual({ cap: 0 });
    expect(twoUnits.lines.a).toEqual([{ name: "Cappuccino", fraction: 1, units: 2 }]);
  });

  it("cuadra al peso con cantidad 3 y total no divisible exacto", () => {
    const completos: Item = { ...it_("comp", 10000), name: "Completo", qty: 3 };
    const members = [m("a"), m("b"), m("c")];
    const s = computeSplit([completos], [claim("comp", "a"), claim("comp", "b"), claim("comp", "c")], members, [receipt(10000)]);
    expect(Object.values(s.owed).reduce((a, b) => a + b, 0)).toBe(10000);
    expect(Object.values(s.owed).sort()).toEqual([3333, 3333, 3334]);
    expect(s.done).toBe(true);
  });
});

describe("redondeo de los pesos sobrantes", () => {
  const spread = (amounts: number[]) => Math.max(...amounts) - Math.min(...amounts);

  it("en partes iguales con propina nadie paga más de $1 que otro", () => {
    const members = ["a", "b", "c", "d", "e", "f", "g", "h"].map(m);
    const s = computeSplit([], [], members, [receipt(187650, { split_mode: "equal", tip_pct: 10 })]);
    const out = Object.values(closingAmounts(s, members));
    expect(out.reduce((a, b) => a + b, 0)).toBe(187650 + 18765);
    expect(out.toSorted()).toEqual([25801, 25802, 25802, 25802, 25802, 25802, 25802, 25802]);
    expect(Object.values(s.owed).reduce((a, b) => a + b, 0)).toBe(187650);
  });

  it("por ítem, quienes consumieron lo mismo no difieren en más de $1 aunque sumen muchos ítems y boletas", () => {
    const members = ["a", "b", "c", "d", "e", "f", "g"].map(m);
    const items: Item[] = [];
    const claims: ReturnType<typeof claim>[] = [];
    const receipts = [receipt(null, { tip_pct: 10 }), receipt(null, { id: "r2", tip_pct: 15 })];
    for (let i = 0; i < 24; i++) {
      items.push({ ...it_(`i${i}`, 1000 + 7 * i), receipt_id: i % 2 ? "r2" : "r" });
      for (const u of i % 3 ? ["a", "b", "c"] : ["a", "b", "c", "d", "e", "f", "g"]) claims.push(claim(`i${i}`, u));
    }
    items.push(it_("promo", -777, "discount"));
    const s = computeSplit(items, claims, members, receipts);
    const out = closingAmounts(s, members);
    expect(spread([out.a, out.b, out.c])).toBeLessThanOrEqual(1);
    expect(spread([out.d, out.e, out.f, out.g])).toBeLessThanOrEqual(1);
    expect(spread([s.owed.a, s.owed.b, s.owed.c])).toBeLessThanOrEqual(1);
    const tips = 1215 + 1951;
    expect(Object.values(out).reduce((a, b) => a + b, 0)).toBe(s.tableTotal + tips);
    expect(Math.min(...Object.values(s.tips), ...Object.values(s.owed))).toBeGreaterThanOrEqual(0);
  });

  it("un descuento mayor que los ítems no deja a nadie en negativo", () => {
    const members = [m("a"), m("b")];
    const s = computeSplit([it_("x", 1000), it_("d", -1500, "discount")], [claim("x", "a")], members, [receipt(-500, { tip_pct: 10 })]);
    expect(closingAmounts(s, members)).toEqual({ a: 0, b: 0 });
  });
});

describe("closingAmounts", () => {
  it("suma propina redondeada por persona", () => {
    const members = [m("a"), m("b")];
    const s = computeSplit([it_("x", 10000), it_("y", 5005)], [claim("x", "a"), claim("y", "b")], members, [receipt(15005, { tip_pct: 10 })]);
    expect(closingAmounts(s, members)).toEqual({ a: 11000, b: 5506 });
  });

  it("miembro sin reclamos queda en 0", () => {
    const members = [m("a"), m("c")];
    const s = computeSplit([it_("x", 8000)], [claim("x", "a")], members, [receipt(8000)]);
    expect(closingAmounts(s, members)).toEqual({ a: 8000, c: 0 });
  });

  it("la suma es exactamente el total de la salida más la propina", () => {
    const members = [m("a"), m("b")];
    const items = [it_("x", 9999), it_("d", -999, "discount")];
    const s = computeSplit(items, [claim("x", "a"), claim("x", "b")], members, [receipt(9000, { tip_pct: 10 })]);
    const out = closingAmounts(s, members);
    expect(out.a + out.b).toBe(9900);
  });
});

describe("varias boletas y partes iguales", () => {
  const members = ["a", "b", "c"].map(m);

  it("divide el total parejo, sin ítems ni reclamos, y cuadra al peso", () => {
    const s = computeSplit([], [], members, [receipt(10000, { split_mode: "equal", merchant: "Asado" })]);
    expect(Object.values(s.owed).sort()).toEqual([3333, 3333, 3334]);
    expect(s.lines.a).toEqual([{ name: "Asado", fraction: 1 / 3, equal: true }]);
    expect(s).toMatchObject({ tableTotal: 10000, assigned: 10000, missing: 0, itemCount: 0, done: true });
  });

  it("suma las boletas en un monto por persona y deja cada descuento y propina en su boleta", () => {
    const items = [
      it_("pizza", 10000), it_("promo", -1000, "discount"),
      { ...it_("bebida", 6000), receipt_id: "r2" },
    ];
    const s = computeSplit(items, [claim("pizza", "a"), claim("bebida", "b")], members, [
      receipt(9000, { tip_pct: 10 }), receipt(6000, { id: "r2" }), receipt(3000, { id: "r3", split_mode: "equal", tip_pct: 20 }),
    ]);
    expect(s.owed).toEqual({ a: 10000, b: 7000, c: 1000 });
    expect(s).toMatchObject({ tableTotal: 18000, assigned: 18000, missing: 0, done: true });
    expect(s.tips).toEqual({ a: 1100, b: 200, c: 200 });
    expect(closingAmounts(s, members)).toEqual({ a: 11100, b: 7200, c: 1200 });
  });

  it("no cuenta una boleta en revisión si ya hay otra lista, ni los reclamos de una boleta pareja", () => {
    const items = [it_("x", 6000), { ...it_("y", 5000), receipt_id: "r2" }];
    const s = computeSplit(items, [claim("x", "a")], members, [
      receipt(6000, { split_mode: "equal" }), receipt(5000, { id: "r2", status: "review" }),
    ]);
    expect(s.owed).toEqual({ a: 2000, b: 2000, c: 2000 });
    expect(s.byItem).toEqual({});
    expect(s).toMatchObject({ tableTotal: 6000, done: true });
  });

  it("no da por lista una salida sin nada que cobrar o con ítems sin dueño", () => {
    expect(computeSplit([], [], members, []).done).toBe(false);
    expect(computeSplit([it_("x", 1000)], [], members, [receipt(1000)]).done).toBe(false);
  });

  it("aplica el monto exacto de propina (tip_amount) sobre boletas con descuento sin aproximar porcentaje", () => {
    const discounted = receipt(32040, { tip_pct: 0, tip_amount: 5340 });
    expect(receiptTip(discounted)).toBe(5340);
    const items = [it_("a", 26700), it_("b", 26700), it_("d", -21360, "discount")];
    const s = computeSplit(items, [claim("a", "a"), claim("b", "b")], ["a", "b"].map(m), [discounted]);
    expect(s.owed).toEqual({ a: 16020, b: 16020 });
    expect(s.tips).toEqual({ a: 2670, b: 2670 });
    expect(closingAmounts(s, ["a", "b"].map(m))).toEqual({ a: 18690, b: 18690 });
  });
});

describe("settleUp", () => {
  const paid = (id: string, total: number, paid_by?: string | null) => receipt(total, { id, paid_by });
  const after = (amounts: Record<string, number>, receipts: Receipt[]) => settleUp(amounts, receipts, "a");

  it("sin pagador registrado, todos le transfieren al anfitrión", () => {
    expect(after({ a: 100, b: 300, c: 200 }, [paid("1", 600), paid("2", 0, null)])).toEqual([
      { from: "b", to: "a", amount: 300 },
      { from: "c", to: "a", amount: 200 },
    ]);
  });

  it("descuenta lo que cada pagador ya puso, con su propina", () => {
    expect(after({ a: 3300, b: 14300 }, [paid("1", 10000), paid("2", 6000, "b")])).toEqual([
      { from: "b", to: "a", amount: 7700 },
    ]);
  });

  it("reconoce la propina a quien pagó la boleta que la lleva", () => {
    const withTip = receipt(10000, { id: "2", paid_by: "b", tip_pct: 10 });
    expect(after({ a: 10500, b: 10500 }, [paid("1", 10000), withTip])).toEqual([{ from: "a", to: "b", amount: 500 }]);
    const withExactTip = receipt(32040, { id: "2", paid_by: "b", tip_pct: 0, tip_amount: 5340 });
    expect(after({ a: 23690, b: 23690 }, [paid("1", 10000), withExactTip])).toEqual([{ from: "a", to: "b", amount: 13690 }]);
  });

  it("cuadra con varios pagadores y montos que no dividen exacto", () => {
    const amounts = { a: 34, b: 33, c: 33, d: 1 };
    const transfers = after(amounts, [paid("1", 1, "a"), paid("2", 1, "b"), paid("3", 1, "c")]);
    const spent: Record<string, number> = { a: 34, b: 34, c: 33, d: 0 };
    for (const { from, to, amount } of transfers) { spent[from] += amount; spent[to] -= amount; }
    expect(spent).toEqual(amounts);
  });

  it("no pide transferencias si nadie debe", () => {
    expect(after({ a: 50, b: 50 }, [paid("1", 5, "a"), paid("2", 5, "b")])).toEqual([]);
    expect(after({ a: 0 }, [paid("1", 0)])).toEqual([]);
  });
});
