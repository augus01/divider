import { describe, expect, it } from "vitest";
import type { TableData } from "@/features/cuenta";
import type { GameRound, GameScore } from "@/features/minijuegos";
import { PAYOUT_DAYS } from "@/shared/retention";
import { amountsToPay, closingStatus, describeLines, tableView, type RoundResults } from "./tableView";

const data = (status: "open" | "closed"): TableData => ({
  bill: {
    id: "b", code: "ABC123", host_id: "ana", status, merchant: null, currency: "CLP", subtotal: null, discount_total: 0,
    total: 10_000, receipt_path: null, parse_ok: true,
  },
  members: [
    { bill_id: "b", user_id: "ana", name: "Ana", is_host: true, amount_due: 5_700 },
    { bill_id: "b", user_id: "beto", name: "Beto", is_host: false, amount_due: 5_300 },
  ],
  receipts: [{ id: "r", bill_id: "b", status: "open", split_mode: "equal", merchant: " ", total: 10_000, parse_ok: true, tip_pct: 10 }],
  items: [], claims: [],
});

const noGames: RoundResults = { rounds: [], scores: [] };
const round = (id: string, minute: number, patch: Partial<GameRound> = {}): GameRound => ({
  id, bill_id: "b", game: "reflejos", castigo_kind: "recargo", castigo_pct: 20, created_by: "ana", created_at: `2026-01-01T00:0${minute}:00Z`, ...patch,
});
const score = (round_id: string, user_id: string, score_ms: number): GameScore => ({
  round_id, bill_id: "b", user_id, score_ms, created_at: "2026-01-01T00:09:00Z",
});
const betoLost: RoundResults = { rounds: [round("r1", 1)], scores: [score("r1", "ana", 200), score("r1", "beto", 400)] };

describe("tableView", () => {
  it("pide los datos de transferencia a cualquier pagador mientras la salida está abierta y solo a quien recibe al cerrar", () => {
    const receives = (table: TableData) => ["ana", "beto"].map((uid) => tableView(table, uid, noGames).receivesMoney);
    const open = data("open");
    expect(tableView(open, "ana", noGames).transfers).toEqual([{ from: "beto", to: "ana", amount: 5_500 }]);
    expect(receives(open)).toEqual([true, false]);
    expect(receives({ ...open, receipts: [{ ...open.receipts[0], paid_by: "beto" }] })).toEqual([false, true]);
    expect(receives({ ...open, members: open.members.slice(0, 1) })).toEqual([false, false]);

    // Con varias boletas y todo asignado, quien pagó una boleta igual puede cargar sus datos antes del cierre aunque deba saldo neto.
    const multiOpen: TableData = {
      ...open,
      receipts: [
        { id: "r1", bill_id: "b", status: "open", split_mode: "equal", merchant: "Fuente", total: 20_000, parse_ok: true, tip_pct: 0, paid_by: "ana" },
        { id: "r2", bill_id: "b", status: "open", split_mode: "equal", merchant: "Café", total: 10_000, parse_ok: true, tip_pct: 0, paid_by: "beto" },
      ],
    };
    expect(tableView(multiOpen, "beto", noGames).done).toBe(true);
    expect(receives(multiOpen)).toEqual([true, true]);
    expect(receives({ ...multiOpen, bill: { ...multiOpen.bill, status: "closed" }, members: [
      { ...open.members[0], amount_due: 15_000 },
      { ...open.members[1], amount_due: 15_000 },
    ] })).toEqual([true, false]);

    const closed = data("closed");
    const closedAt = (hours: number) => ({ ...closed, bill: { ...closed.bill, closed_at: new Date(Date.now() - hours * 3_600_000).toISOString() } });
    expect(receives(closedAt(PAYOUT_DAYS * 24 - 1))).toEqual([true, false]);
    expect(receives(closedAt(PAYOUT_DAYS * 24 + 1))).toEqual([false, false]);
  });

  it("abierta: suma consumo y propina, y solo el anfitrión puede dividir", () => {
    const view = tableView(data("open"), "ana", noGames);
    expect(view.finalOf("beto")).toBe(5_500);
    expect([view.nameOf("ana"), view.nameOf("beto"), view.nameOf("x")]).toEqual(["Tú", "Beto", "Alguien"]);
    expect(view.canEditSplit).toBe(true);
    expect(tableView(data("open"), "beto", noGames).canEditSplit).toBe(false);
    expect(view.receipts.map(view.receiptName)).toEqual(["Boleta 1"]);
  });

  it("cerrada: muestra lo guardado y separa lo que movió el juego", () => {
    const view = tableView(data("closed"), "ana", noGames);
    expect(view.finalOf("ana")).toBe(5_700);
    expect(view.breakdownOf("ana")).toContain("+ recargo $200");
    expect(view.breakdownOf("beto")).toContain("− descuento $200");
    expect(view.canEditSplit).toBe(false);
  });

  it("abierta: todos ven el recargo del juego antes de cerrar, igual a lo que se guarda", () => {
    for (const uid of ["ana", "beto"]) {
      const view = tableView(data("open"), uid, betoLost);
      expect(view.amounts).toEqual({ ana: 4_500, beto: 6_500 });
      expect(view.amounts).toEqual(amountsToPay(view.split, view.members, betoLost));
      expect(view.finalOf("beto")).toBe(6_500);
      expect(view.breakdownOf("beto")).toBe("Consumo $5.000 + propina $500 + recargo $1.000");
      expect(view.breakdownOf("ana")).toBe("Consumo $5.000 + propina $500 − descuento $1.000");
    }
  });

  it("abierta: una ronda sin terminar no mueve los montos y una terminada sin recargo borra el anterior", () => {
    const unfinished = { rounds: [...betoLost.rounds, round("r2", 2)], scores: [...betoLost.scores, score("r2", "ana", 300)] };
    expect(tableView(data("open"), "ana", unfinished).amounts).toEqual({ ana: 4_500, beto: 6_500 });
    const superseded = {
      rounds: [...betoLost.rounds, round("r2", 2, { castigo_kind: "none" })],
      scores: [...betoLost.scores, score("r2", "ana", 300), score("r2", "beto", 200)],
    };
    const view = tableView(data("open"), "ana", superseded);
    expect(view.amounts).toEqual({ ana: 5_500, beto: 5_500 });
    expect(view.gameLabel("beto")).toBeNull();
  });

  it("abierta: con pesos sobrantes, propina y recargo todos ven montos que suman el total", () => {
    const open = data("open");
    const uneven: TableData = {
      ...open,
      members: [...open.members, { bill_id: "b", user_id: "caro", name: "Caro", is_host: false, amount_due: null }],
      receipts: open.receipts.map((r) => ({ ...r, total: 187_651 })),
    };
    const results = { ...betoLost, scores: [...betoLost.scores, score("r1", "caro", 300)] };
    const before = tableView(uneven, "ana", noGames).amounts;
    const [ana, beto, caro] = ["ana", "beto", "caro"].map((uid) => tableView(uneven, uid, results));
    expect(beto.amounts).toEqual(ana.amounts);
    expect(caro.amounts).toEqual(ana.amounts);
    expect(Object.values(ana.amounts).reduce((a, b) => a + b, 0)).toBe(187_651 + 18_765);
    expect(Math.max(...Object.values(before)) - Math.min(...Object.values(before))).toBeLessThanOrEqual(1);
    expect(ana.amounts.beto - before.beto).toBe(before.ana - ana.amounts.ana + before.caro - ana.amounts.caro);
    expect(ana.amounts.beto).toBeGreaterThan(before.beto);
  });

  it("abierta: respeta tip_amount exacto cuando la boleta trae propina sugerida fija", () => {
    const fixed = data("open");
    fixed.receipts = [{ ...fixed.receipts[0], total: 32_040, tip_pct: 0, tip_amount: 5_340 }];
    const view = tableView(fixed, "ana", noGames);
    expect(view.tipTotal).toBe(5_340);
    expect(view.finalOf("ana")).toBe(18_690);
    expect(view.finalOf("beto")).toBe(18_690);
  });

  it("cerrada: las rondas ya no cambian lo guardado", () => {
    expect(tableView(data("closed"), "ana", betoLost).amounts).toEqual({ ana: 5_700, beto: 5_300 });
  });

  it("abierta: aplica recargo fijo, ruleta (con propina en $0) y cara o sello conservando el total", () => {
    const fixed: RoundResults = {
      rounds: [round("r-fixed", 1, { castigo_kind: "monto", castigo_amount: 2_000 })],
      scores: [score("r-fixed", "ana", 200), score("r-fixed", "beto", 400)],
    };
    expect(tableView(data("open"), "ana", fixed).amounts).toEqual({ ana: 3_500, beto: 7_500 });

    const roulette: RoundResults = {
      rounds: [round("r-ruleta", 2, { game: "ruleta", castigo_kind: "none", target_user_id: "ana", player_ids: ["ana", "beto"] })],
      scores: [],
    };
    const rView = tableView(data("open"), "ana", roulette);
    expect(rView.amounts).toEqual({ ana: 0, beto: 11_000 });
    expect(rView.breakdownOf("ana")).toBe("Consumo $5.000 + propina $500 − descuento $5.500");

    const coinPending: RoundResults = {
      rounds: [...roulette.rounds, round("r-moneda", 3, { game: "moneda", castigo_kind: "none", target_user_id: "beto", coin_choice: null, coin_result: null, player_ids: ["ana", "beto"] })],
      scores: [],
    };
    expect(tableView(data("open"), "ana", coinPending).amounts).toEqual({ ana: 0, beto: 11_000 });

    const coinLost: RoundResults = {
      rounds: [round("r-moneda", 3, { game: "moneda", castigo_kind: "none", target_user_id: "beto", coin_choice: "cara", coin_result: "sello", player_ids: ["ana", "beto"] })],
      scores: [],
    };
    expect(tableView(data("open"), "ana", coinLost).amounts).toEqual({ ana: 0, beto: 11_000 });
  });

  it("abierta: reconoce al ganador de azar aunque todavía no tenga consumos", () => {
    const open = data("open");
    const itemsTable: TableData = {
      ...open,
      receipts: [{ id: "r", bill_id: "b", status: "open", split_mode: "items", merchant: "Pizzería", total: 10_000, parse_ok: true, tip_pct: 0 }],
      items: [{ id: "i", bill_id: "b", receipt_id: "r", kind: "item", name: "Pizza", qty: 1, unit_price: 10_000, line_total: 10_000, position: 0 }],
      claims: [{ item_id: "i", user_id: "beto", bill_id: "b", shares: 1 }],
    };
    const roulette: RoundResults = {
      rounds: [round("r-ruleta", 2, { game: "ruleta", castigo_kind: "none", target_user_id: "ana", player_ids: ["ana", "beto"] })],
      scores: [],
    };
    const view = tableView(itemsTable, "ana", roulette);
    expect(view.amounts).toEqual({ ana: 0, beto: 10_000 });
    expect(view.chanceWinOf("ana")).toBe("ruleta");
    expect(view.chanceWinOf("beto")).toBeNull();
    expect(view.breakdownOf("ana")).toBeNull();

    const coin: RoundResults = {
      rounds: [round("r-moneda", 3, { game: "moneda", castigo_kind: "none", target_user_id: "beto", coin_choice: "cara", coin_result: "cara", player_ids: ["ana", "beto"] })],
      scores: [],
    };
    expect(tableView(itemsTable, "beto", coin).chanceWinOf("beto")).toBe("moneda");
    const coinLost: RoundResults = {
      rounds: [round("r-moneda", 3, { game: "moneda", castigo_kind: "none", target_user_id: "beto", coin_choice: "cara", coin_result: "sello", player_ids: ["ana", "beto"] })],
      scores: [],
    };
    expect(tableView(itemsTable, "beto", coinLost).chanceWinOf("beto")).toBeNull();
  });
});

it("describe lo que lleva cada persona", () => {
  expect(describeLines()).toBe("");
  expect(describeLines([{ name: "Pizza", fraction: .5 }, { name: "Jugo", fraction: 1 }])).toBe("la mitad del Pizza y Jugo");
  expect(describeLines([{ name: "Cappuccino", fraction: .5, units: 1 }, { name: "Medialuna", fraction: 1, units: 2 }]))
    .toBe("1 Cappuccino y 2 Medialuna");
});

it("dice si la salida se puede cerrar y qué falta", () => {
  const ok = { done: true, missingItems: 0, unfinished: [] };
  expect(closingStatus(ok)).toEqual({ ready: true, label: "Lista para cerrar" });
  expect(closingStatus({ ...ok, done: false, missingItems: 1 })).toEqual({ ready: false, label: "1 sin asignar" });
  expect(closingStatus({ ...ok, done: false, missingItems: 3 }).label).toBe("3 sin asignar");
  expect(closingStatus({ ...ok, done: false })).toEqual({ ready: false, label: "Falta la boleta" });
  expect(closingStatus({ ...ok, unfinished: ["r"] })).toEqual({ ready: false, label: "Falta terminar 1 boleta" });
});
