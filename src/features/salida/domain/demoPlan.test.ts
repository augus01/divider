import { describe, expect, it } from "vitest";
import type { TableData } from "@/features/cuenta";
import { DEMO_FRIENDS, nextDemoAction } from "./demoPlan";

function demoTable(patch: Partial<TableData> = {}, billPatch: Partial<TableData["bill"]> = {}): TableData {
  return {
    bill: {
      id: "b1", code: "DEMO01", host_id: "host", status: "open", merchant: "Café La Esquina", currency: "CLP",
      subtotal: 10000, discount_total: 0, total: 10000, receipt_path: null, parse_ok: true, is_demo: true,
      ...billPatch,
    },
    members: [{ bill_id: "b1", user_id: "host", name: "Tú", is_host: true, is_simulated: false }],
    receipts: [{
      id: "r1", bill_id: "b1", status: "open", split_mode: "items", merchant: "Café La Esquina",
      total: 10000, parse_ok: true, tip_pct: 0, tip_amount: null,
    }],
    items: [
      { id: "i1", bill_id: "b1", receipt_id: "r1", kind: "item", name: "Cappuccino", qty: 2, unit_price: 2500, line_total: 5000, position: 0 },
      { id: "i2", bill_id: "b1", receipt_id: "r1", kind: "item", name: "Jugo natural", qty: 1, unit_price: 3000, line_total: 3000, position: 1 },
      { id: "i3", bill_id: "b1", receipt_id: "r1", kind: "item", name: "Medialuna", qty: 2, unit_price: 1000, line_total: 2000, position: 2 },
    ],
    claims: [],
    ...patch,
  };
}

const allMembers = [
  { bill_id: "b1", user_id: "host", name: "Tú", is_host: true, is_simulated: false },
  ...DEMO_FRIENDS.map((f) => ({ bill_id: "b1", user_id: f.userId, name: f.name, is_host: false, is_simulated: true })),
];

describe("nextDemoAction", () => {
  it("no actúa nunca en salidas reales", () => {
    expect(nextDemoAction(demoTable({}, { is_demo: false }))).toBeNull();
    expect(nextDemoAction(demoTable({}, { is_demo: undefined }))).toBeNull();
  });

  it("suma a Cata, Benja y Sofi en orden y luego reclama ítems dejando unidades libres para el usuario", () => {
    let table = demoTable();
    expect(nextDemoAction(table)).toEqual({ kind: "join", memberKey: "cata" });

    table = demoTable({ members: allMembers.slice(0, 2) });
    expect(nextDemoAction(table)).toEqual({ kind: "join", memberKey: "benja" });

    table = demoTable({ members: allMembers.slice(0, 3) });
    expect(nextDemoAction(table)).toEqual({ kind: "join", memberKey: "sofi" });

    // Con allowClaims en falso (pantalla QR), se detiene tras sumar a los tres.
    table = demoTable({ members: allMembers });
    expect(nextDemoAction(table, [], { allowClaims: false })).toBeNull();

    // En la salida, Cata toma 1 de 2 Cappuccino, Benja toma el Jugo y Sofi toma 1 de 2 Medialuna.
    expect(nextDemoAction(table)).toEqual({ kind: "claim", memberKey: "cata", itemId: "i1" });
    table.claims.push({ bill_id: "b1", item_id: "i1", user_id: "demo:cata", shares: 1 });

    expect(nextDemoAction(table)).toEqual({ kind: "claim", memberKey: "benja", itemId: "i2" });
    table.claims.push({ bill_id: "b1", item_id: "i2", user_id: "demo:benja", shares: 1 });

    expect(nextDemoAction(table)).toEqual({ kind: "claim", memberKey: "sofi", itemId: "i3" });
    table.claims.push({ bill_id: "b1", item_id: "i3", user_id: "demo:sofi", shares: 1 });

    // Ya reclamaron los tres y quedan 1 Cappuccino y 1 Medialuna libres para el usuario.
    expect(nextDemoAction(table)).toBeNull();
  });

  it("nunca toma la última unidad libre si el usuario ya eligió casi todo", () => {
    const table = demoTable({
      members: allMembers,
      claims: [
        { bill_id: "b1", item_id: "i1", user_id: "host", shares: 2 },
        { bill_id: "b1", item_id: "i2", user_id: "host", shares: 1 },
        { bill_id: "b1", item_id: "i3", user_id: "host", shares: 1 },
      ],
    });
    expect(nextDemoAction(table)).toBeNull();
  });

  it("al cerrar, marca exactamente un pago simulado de forma idempotente", () => {
    const closed = demoTable({
      members: [
        { bill_id: "b1", user_id: "host", name: "Tú", is_host: true, is_simulated: false, amount_due: 3500 },
        { bill_id: "b1", user_id: "demo:cata", name: "Cata", is_host: false, is_simulated: true, amount_due: 2500 },
        { bill_id: "b1", user_id: "demo:benja", name: "Benja", is_host: false, is_simulated: true, amount_due: 3000 },
        { bill_id: "b1", user_id: "demo:sofi", name: "Sofi", is_host: false, is_simulated: true, amount_due: 1000 },
      ],
    }, { status: "closed" });

    expect(nextDemoAction(closed, [])).toEqual({ kind: "pay" });
    expect(nextDemoAction(closed, [{ from_user: "demo:cata", to_user: "host" }])).toBeNull();
  });
});
