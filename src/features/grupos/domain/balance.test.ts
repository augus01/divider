import { describe, expect, it } from "vitest";
import { computeGroupBalances, personalGroupBalances, type GroupLedgerBill } from "./balance";

describe("saldo acumulado de grupos", () => {
  it("suma deudas de varias salidas cerradas, netea sentidos opuestos y descuenta pagos marcados", () => {
    const bills: GroupLedgerBill[] = [
      {
        id: "b1",
        host_id: "u1",
        currency: "CLP",
        closed_at: "2026-12-28T20:00:00Z",
        members: [
          { user_id: "u1", name: "Augusto", amount_due: 5000 },
          { user_id: "u2", name: "Cata", amount_due: 5000 },
        ],
        receipts: [{ id: "r1", status: "open", total: 10000, tip_pct: 0, tip_amount: null, paid_by: "u1" }],
        payments: [],
      },
      {
        id: "b2",
        host_id: "u1",
        currency: "CLP",
        closed_at: "2026-12-29T20:00:00Z",
        members: [
          { user_id: "u1", name: "Augusto", amount_due: 6500 },
          { user_id: "u2", name: "Cata", amount_due: 3500 },
        ],
        receipts: [{ id: "r2", status: "open", total: 10000, tip_pct: 0, tip_amount: null, paid_by: "u1" }],
        payments: [],
      },
      {
        id: "b3",
        host_id: "u2",
        currency: "CLP",
        closed_at: "2026-12-30T20:00:00Z",
        members: [
          { user_id: "u1", name: "Augusto", amount_due: 2000 },
          { user_id: "u2", name: "Cata", amount_due: 2000 },
        ],
        receipts: [{ id: "r3", status: "open", total: 4000, tip_pct: 0, tip_amount: null, paid_by: "u2" }],
        // Esta salida ya se pagó: no cambia el saldo de $8.500 que Cata debe a Augusto.
        payments: [{ from_user: "u1", to_user: "u2" }],
      },
    ];

    const balances = computeGroupBalances(bills);
    expect(balances).toEqual([{ from: "u2", to: "u1", amount: 8500, currency: "CLP" }]);

    const names: Record<string, string> = { u1: "Augusto", u2: "Cata" };
    const forHost = personalGroupBalances(balances, "u1", (id) => names[id] ?? id);
    expect(forHost[0].sentence).toBe("Cata te debe $8.500 en total");

    const forCata = personalGroupBalances(balances, "u2", (id) => names[id] ?? id);
    expect(forCata[0].sentence).toBe("Le debes $8.500 a Augusto en total");
  });

  it("netea deudas cruzadas impagas y queda al día cuando se anulan", () => {
    const bills: GroupLedgerBill[] = [
      {
        id: "b1",
        host_id: "u1",
        currency: "CLP",
        closed_at: "2026-12-28T20:00:00Z",
        members: [
          { user_id: "u1", name: "Augusto", amount_due: 4000 },
          { user_id: "u2", name: "Cata", amount_due: 4000 },
        ],
        receipts: [{ id: "r1", status: "open", total: 8000, tip_pct: 0, tip_amount: null, paid_by: "u1" }],
        payments: [],
      },
      {
        id: "b2",
        host_id: "u2",
        currency: "CLP",
        closed_at: "2026-12-29T20:00:00Z",
        members: [
          { user_id: "u1", name: "Augusto", amount_due: 4000 },
          { user_id: "u2", name: "Cata", amount_due: 4000 },
        ],
        receipts: [{ id: "r2", status: "open", total: 8000, tip_pct: 0, tip_amount: null, paid_by: "u2" }],
        payments: [],
      },
    ];
    expect(computeGroupBalances(bills)).toEqual([]);
  });
});
