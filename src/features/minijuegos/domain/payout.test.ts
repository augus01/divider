import { describe, expect, it } from "vitest";
import type { Member } from "@/features/cuenta";
import { computeLeaderboard, type GameRound, type GameScore } from "./games";
import { applyRoundSurcharge, computeRoundSurcharge } from "./payout";

const members: Member[] = [
  { bill_id: "b1", user_id: "u1", name: "Cata", is_host: true },
  { bill_id: "b1", user_id: "u2", name: "Pablo", is_host: false },
  { bill_id: "b1", user_id: "u3", name: "Sofi", is_host: false },
];

const round = (overrides: Partial<GameRound> = {}): GameRound => ({
  id: "r1",
  bill_id: "b1",
  game: "reflejos",
  castigo_kind: "monto",
  castigo_pct: 10,
  castigo_amount: 3000,
  created_by: "u1",
  created_at: "2026-12-30T20:00:00Z",
  player_ids: ["u1", "u2", "u3"],
  ...overrides,
});

const score = (user_id: string, score_ms: number): GameScore => ({
  round_id: "r1",
  bill_id: "b1",
  user_id,
  score_ms,
  created_at: "2026-12-30T20:01:00Z",
});

const sum = (amounts: Record<string, number>) => Object.values(amounts).reduce((a, b) => a + b, 0);

describe("computeRoundSurcharge: monto fijo", () => {
  it("aplica el monto fijo al último lugar y lo descuenta en partes iguales a los demás", () => {
    const r = round({ castigo_kind: "monto", castigo_amount: 3001 });
    const board = computeLeaderboard(r, [score("u1", 200), score("u2", 300), score("u3", 450)], members);
    const owed = { u1: 5000, u2: 5000, u3: 5000 };
    const totals = { u1: 5500, u2: 5500, u3: 5500 };
    const payout = computeRoundSurcharge(board, r, owed, totals);

    expect(payout?.extra).toBe(3001);
    expect(payout?.losers).toMatchObject([{ uid: "u3", extra: 3001 }]);
    expect(payout?.others).toMatchObject([{ uid: "u1", discount: 1501 }, { uid: "u2", discount: 1500 }]);
    const adjusted = applyRoundSurcharge(totals, payout);
    expect(adjusted).toEqual({ u1: 3999, u2: 4000, u3: 8501 });
    expect(sum(adjusted)).toBe(sum(totals));
  });

  it("divide el monto fijo en partes iguales entre quienes empatan en el último lugar", () => {
    const r = round({ castigo_kind: "monto", castigo_amount: 3001 });
    const board = computeLeaderboard(r, [score("u1", 200), score("u2", 450), score("u3", 450)], members);
    const totals = { u1: 10000, u2: 5000, u3: 5000 };
    const payout = computeRoundSurcharge(board, r, totals, totals);

    expect(payout?.extra).toBe(3001);
    expect(payout?.losers).toMatchObject([{ uid: "u2", extra: 1501 }, { uid: "u3", extra: 1500 }]);
    expect(payout?.others).toMatchObject([{ uid: "u1", discount: 3001 }]);
    const adjusted = applyRoundSurcharge(totals, payout);
    expect(adjusted).toEqual({ u1: 6999, u2: 6501, u3: 6500 });
    expect(sum(adjusted)).toBe(sum(totals));
  });

  it("topa el monto fijo a la suma absorbible de los demás para evitar montos negativos", () => {
    const r = round({ castigo_kind: "monto", castigo_amount: 20000 });
    const board = computeLeaderboard(r, [score("u1", 200), score("u2", 300), score("u3", 450)], members);
    const totals = { u1: 1200, u2: 800, u3: 10000 };
    const payout = computeRoundSurcharge(board, r, totals, totals);

    expect(payout?.extra).toBe(2000);
    const adjusted = applyRoundSurcharge(totals, payout);
    expect(adjusted).toEqual({ u1: 0, u2: 0, u3: 12000 });
    expect(sum(adjusted)).toBe(sum(totals));
  });

  it("devuelve null cuando el monto fijo falta o es cero", () => {
    const r = round({ castigo_kind: "monto", castigo_amount: 0 });
    const board = computeLeaderboard(r, [score("u1", 200), score("u2", 400), score("u3", 500)], members);
    expect(computeRoundSurcharge(board, r, { u1: 5000, u2: 5000, u3: 5000 })).toBeNull();
  });
});

describe("computeRoundSurcharge: ruleta", () => {
  it("deja al ganador en $0 (consumo + propina) y reparte su parte en partes iguales entre los demás", () => {
    const r = round({ game: "ruleta", castigo_kind: "none", castigo_amount: null, target_user_id: "u2" });
    const board = computeLeaderboard(r, [], members);
    const owed = { u1: 10000, u2: 10001, u3: 8000 };
    const totals = { u1: 11000, u2: 11001, u3: 8800 };
    const payout = computeRoundSurcharge(board, r, owed, totals);

    expect(payout?.extra).toBe(11001);
    expect(payout?.others).toMatchObject([{ uid: "u2", discount: 11001 }]);
    expect(payout?.losers).toMatchObject([{ uid: "u1", extra: 5501 }, { uid: "u3", extra: 5500 }]);
    const adjusted = applyRoundSurcharge(totals, payout);
    expect(adjusted).toEqual({ u1: 16501, u2: 0, u3: 14300 });
    expect(sum(adjusted)).toBe(sum(totals));
  });

  it("maneja ganador con consumo $0 sin error ni cambio en los montos", () => {
    const r = round({ game: "ruleta", castigo_kind: "none", castigo_amount: null, target_user_id: "u1" });
    const board = computeLeaderboard(r, [], members);
    const totals = { u1: 0, u2: 6000, u3: 4000 };
    const payout = computeRoundSurcharge(board, r, totals, totals);

    expect(payout?.extra).toBe(0);
    expect(applyRoundSurcharge(totals, payout)).toEqual(totals);
  });
});

describe("computeRoundSurcharge: cara o sello", () => {
  it("no aplica ajuste mientras no se haya lanzado la moneda", () => {
    const r = round({ game: "moneda", castigo_kind: "none", castigo_amount: null, target_user_id: "u1", coin_choice: null, coin_result: null });
    const board = computeLeaderboard(r, [], members);
    expect(board.allDone).toBe(false);
    expect(computeRoundSurcharge(board, r, { u1: 5000, u2: 5000, u3: 5000 })).toBeNull();
  });

  it("si el retador acierta queda en $0 y el resto cubre su total en partes iguales", () => {
    const r = round({
      game: "moneda", castigo_kind: "none", castigo_amount: null,
      target_user_id: "u1", coin_choice: "cara", coin_result: "cara",
    });
    const board = computeLeaderboard(r, [], members);
    const totals = { u1: 11000, u2: 7700, u3: 5500 };
    const payout = computeRoundSurcharge(board, r, totals, totals);
    const adjusted = applyRoundSurcharge(totals, payout);

    expect(adjusted).toEqual({ u1: 0, u2: 13200, u3: 11000 });
    expect(sum(adjusted)).toBe(sum(totals));
  });

  it("si el retador falla paga el doble y su extra se descuenta parejo a los demás", () => {
    const r = round({
      game: "moneda", castigo_kind: "none", castigo_amount: null,
      target_user_id: "u2", coin_choice: "cara", coin_result: "sello",
    });
    const board = computeLeaderboard(r, [], members);
    const totals = { u1: 10000, u2: 6000, u3: 8000 };
    const payout = computeRoundSurcharge(board, r, totals, totals);
    const adjusted = applyRoundSurcharge(totals, payout);

    expect(adjusted).toEqual({ u1: 7000, u2: 12000, u3: 5000 });
    expect(sum(adjusted)).toBe(sum(totals));
  });

  it("si el retador falla y su parte supera lo que deben todos los demás, topa el descuento a $0 sin negativos", () => {
    const r = round({
      game: "moneda", castigo_kind: "none", castigo_amount: null,
      target_user_id: "u1", coin_choice: "sello", coin_result: "cara",
    });
    const board = computeLeaderboard(r, [], members);
    const totals = { u1: 20000, u2: 3000, u3: 4000 };
    const payout = computeRoundSurcharge(board, r, totals, totals);
    const adjusted = applyRoundSurcharge(totals, payout);

    expect(adjusted).toEqual({ u1: 27000, u2: 0, u3: 0 });
    expect(sum(adjusted)).toBe(sum(totals));
  });
});
