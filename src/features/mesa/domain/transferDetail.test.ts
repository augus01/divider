import { describe, expect, it } from "vitest";
import type { Receipt } from "@/features/cuenta";
import { explainTransfer, explainTransfers } from "./transferDetail";

const receipt = (id: string, merchant: string, total: number, paid_by: string | null = null, tip_pct = 0): Receipt => ({
  id, bill_id: "b", status: "open", split_mode: "equal", merchant, total, parse_ok: true, tip_pct, paid_by,
});

const names: Record<string, string> = { host: "Anfitrión", g1: "Invitado", g2: "Invitado 2", g3: "Caro" };
const nameOf = (uid: string) => (u: string) => (u === uid ? "Tú" : names[u] ?? "Alguien");
const receiptName = (r: Receipt) => r.merchant?.trim() || "Boleta";

describe("explainTransfer", () => {
  it("explica el descuento de lo pagado por ambos lados con varias boletas", () => {
    const receipts = [
      receipt("r1", "Fuente La Chilena", 20_000, "host"),
      receipt("r2", "Café La Esquina", 10_000, "g1"),
      receipt("r3", "Picada Don Lucho", 16_000, "g2"),
    ];
    const amounts = { host: 28_667, g1: 8_666, g2: 8_667 };
    const ctx = { amounts, receipts, hostId: "host", uid: "host", cur: "CLP", nameOf: nameOf("host"), receiptName };

    expect(explainTransfer({ from: "host", to: "g2", amount: 7_333 }, ctx)).toEqual([
      "Tu parte $28.667 − pagaste $20.000 (Fuente La Chilena) = te faltan $8.667.",
      "Invitado 2 pagó $16.000 (Picada Don Lucho) − su parte $8.667 = le deben transferir $7.333.",
    ]);
    expect(explainTransfer({ from: "host", to: "g1", amount: 1_334 }, ctx)).toEqual([
      "Tu parte $28.667 − pagaste $20.000 (Fuente La Chilena) = te faltan $8.667.",
      "Invitado pagó $10.000 (Café La Esquina) − su parte $8.666 = le deben transferir $1.334.",
    ]);
  });

  it("explica el caso simple cuando quien debe no pagó boletas y no nombra a terceros", () => {
    const receipts = [receipt("r1", "Pizzería", 37_200, "g1")];
    const amounts = { host: 12_400, g1: 12_400, g2: 12_400 };
    const ctx = { amounts, receipts, hostId: "host", uid: "g2", cur: "CLP", nameOf: nameOf("g2"), receiptName };
    const lines = explainTransfer({ from: "g2", to: "g1", amount: 12_400 }, ctx);
    expect(lines).toEqual([
      "Tu parte es $12.400 y no pagaste boletas.",
      "Invitado pagó $37.200 (Pizzería) − su parte $12.400 = le deben transferir $24.800.",
    ]);
    expect(lines.join(" ")).not.toContain("Anfitrión");
  });

  it("explica desde el punto de vista de quien recibe plata", () => {
    const receipts = [
      receipt("r1", "Fuente La Chilena", 20_000, "host"),
      receipt("r2", "Café La Esquina", 10_000, "g1"),
      receipt("r3", "Picada Don Lucho", 16_000, "host"),
    ];
    const amounts = { host: 13_000, g1: 33_000 };
    const ctx = { amounts, receipts, hostId: "host", uid: "host", cur: "CLP", nameOf: nameOf("host"), receiptName };
    expect(explainTransfer({ from: "g1", to: "host", amount: 23_000 }, ctx)).toEqual([
      "Invitado: su parte $33.000 − pagó $10.000 (Café La Esquina) = debe transferir $23.000.",
      "Pagaste $36.000 (Fuente La Chilena y Picada Don Lucho) − tu parte $13.000 = te deben transferir $23.000.",
    ]);
  });

  it("aclara cuando una transferencia cubre solo parte del saldo pendiente", () => {
    const receipts = [receipt("r1", "Bar", 12_000, "g1"), receipt("r2", "Taxis", 8_000, "g2")];
    const amounts = { host: 10_000, g3: 10_000, g1: 0, g2: 0 };
    const ctx = { amounts, receipts, hostId: "host", uid: "g3", cur: "CLP", nameOf: nameOf("g3"), receiptName };
    expect(explainTransfer({ from: "g3", to: "g1", amount: 2_000 }, ctx)).toEqual([
      "Tu parte es $10.000 y no pagaste boletas.",
      "Invitado pagó $12.000 (Bar) y no tuvo consumo = le deben transferir $12.000.",
      "Esta transferencia cubre $2.000 de tus $10.000 pendientes.",
    ]);
  });
});

describe("explainTransfers", () => {
  it("muestra la explicación propia una sola vez cuando varias personas le deben al mismo pagador", () => {
    const receipts = [receipt("r1", "Café La Esquina", 16_000, "host")];
    const amounts = { host: 4_000, g1: 4_000, g2: 4_000, g3: 4_000 };
    const ctx = { amounts, receipts, hostId: "host", uid: "host", cur: "CLP", nameOf: nameOf("host"), receiptName };
    const breakdown = explainTransfers([
      { from: "g1", to: "host", amount: 4_000 },
      { from: "g2", to: "host", amount: 4_000 },
      { from: "g3", to: "host", amount: 4_000 },
    ], ctx);

    expect(breakdown.ownLine).toBe("Pagaste $16.000 (Café La Esquina) − tu parte $4.000 = te deben transferir $12.000.");
    expect(breakdown.byTransfer).toEqual([
      ["La parte de Invitado es $4.000 y no pagó boletas."],
      ["La parte de Invitado 2 es $4.000 y no pagó boletas."],
      ["La parte de Caro es $4.000 y no pagó boletas."],
    ]);
    for (const lines of breakdown.byTransfer) {
      expect(lines.join(" ")).not.toContain("Pagaste $16.000");
    }
  });

  it("muestra la explicación propia una sola vez cuando el usuario debe a varios pagadores", () => {
    const receipts = [
      receipt("r1", "Fuente La Chilena", 20_000, "host"),
      receipt("r2", "Café La Esquina", 10_000, "g1"),
      receipt("r3", "Picada Don Lucho", 16_000, "g2"),
    ];
    const amounts = { host: 28_667, g1: 8_666, g2: 8_667 };
    const ctx = { amounts, receipts, hostId: "host", uid: "host", cur: "CLP", nameOf: nameOf("host"), receiptName };
    const breakdown = explainTransfers([
      { from: "host", to: "g2", amount: 7_333 },
      { from: "host", to: "g1", amount: 1_334 },
    ], ctx);

    expect(breakdown.ownLine).toBe("Tu parte $28.667 − pagaste $20.000 (Fuente La Chilena) = te faltan $8.667.");
    expect(breakdown.byTransfer).toEqual([
      ["Invitado 2 pagó $16.000 (Picada Don Lucho) − su parte $8.667 = le deben transferir $7.333."],
      ["Invitado pagó $10.000 (Café La Esquina) − su parte $8.666 = le deben transferir $1.334."],
    ]);
  });
});
