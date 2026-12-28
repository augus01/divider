import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DEMO_RECEIPTS, loadDemoReceipt } from "./demo";
import { saveReceipt } from "./receipts";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/infrastructure/supabase", () => ({ supabase: { rpc } }));

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
  });
  rpc.mockReset().mockResolvedValue({ error: null });
});
afterEach(() => vi.unstubAllGlobals());

const sent = () => rpc.mock.calls.map(([, args]) => args);

it("carga cada boleta en orden, cuadrada y de hasta $20.000, y vuelve a la primera", async () => {
  for (let i = 0; i <= DEMO_RECEIPTS.length; i++) await loadDemoReceipt("mesa");

  expect(sent().map((a) => [a.p_receipt.merchant, a.p_receipt.total])).toEqual([
    ["Café La Esquina", 10_000],
    ["Picada Don Lucho", 16_000],
    ["Pizzería El Horno", 16_000],
    ["Fuente La Chilena", 20_000],
    ["Café La Esquina", 10_000],
  ]);
  for (const { p_items, p_receipt } of sent()) {
    expect(p_items.reduce((s: number, r: { line_total: number }) => s + r.line_total, 0)).toBe(p_receipt.total);
    expect(p_receipt.total).toBeLessThanOrEqual(20_000);
  }
});

it("si falla la carga, el reintento usa la misma boleta", async () => {
  rpc.mockResolvedValueOnce({ error: { message: "sin red" } });
  await expect(loadDemoReceipt("mesa")).rejects.toThrow("No pudimos guardar la boleta");
  await loadDemoReceipt("mesa");
  expect(sent().map((a) => a.p_receipt.merchant)).toEqual(["Café La Esquina", "Café La Esquina"]);
});

it("si la base pide confirmar reclamos, devuelve los ítems y un texto en español", async () => {
  rpc.mockResolvedValueOnce({ error: { code: "PT409", message: "receipt claims require confirmation", details: '["a","b"]' } });
  const result = await saveReceipt({ billId: "mesa", receiptId: "r", items: [], receipt: { subtotal: 0, discount_total: 0 } });
  expect(result.claimedItemIds).toEqual(["a", "b"]);
  expect(result.error).toBe("Alguien ya eligió ítems de esta boleta. Revísala y vuelve a intentar.");
});
