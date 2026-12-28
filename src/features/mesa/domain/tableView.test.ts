import { describe, expect, it } from "vitest";
import type { TableData } from "@/features/cuenta";
import { describeLines, tableView } from "./tableView";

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

describe("tableView", () => {
  it("abierta: suma consumo y propina, y solo el anfitrión puede dividir", () => {
    const view = tableView(data("open"), "ana");
    expect(view.finalOf("beto")).toBe(5_500);
    expect([view.nameOf("ana"), view.nameOf("beto"), view.nameOf("x")]).toEqual(["Tú", "Beto", "Alguien"]);
    expect([view.canEditSplit, view.minigamesPath]).toEqual([true, "/b/b/ronda"]);
    expect(tableView(data("open"), "beto").canEditSplit).toBe(false);
    expect(view.receipts.map(view.receiptName)).toEqual(["Boleta 1"]);
  });

  it("cerrada: muestra lo guardado y separa lo que movió el juego", () => {
    const view = tableView(data("closed"), "ana");
    expect(view.finalOf("ana")).toBe(5_700);
    expect(view.breakdownOf("ana")).toContain("+ recargo $200");
    expect(view.breakdownOf("beto")).toContain("− descuento $200");
    expect(view.canEditSplit).toBe(false);
  });
});

it("describe lo que lleva cada persona", () => {
  expect(describeLines()).toBe("Toca lo que comiste para sumarlo a tu parte");
  expect(describeLines([{ name: "Pizza", fraction: .5 }, { name: "Jugo", fraction: 1 }])).toBe("la mitad del Pizza y Jugo");
});
