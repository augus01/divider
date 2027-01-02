import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createRound, flipRoundCoin, joinLobby } from "./rounds";

const { rpc, readRows } = vi.hoisted(() => ({ rpc: vi.fn(), readRows: vi.fn() }));
vi.mock("@/infrastructure/http", () => ({ rpc, readRows }));

beforeEach(() => {
  vi.useFakeTimers();
  rpc.mockReset().mockResolvedValue({ error: null });
  readRows.mockReset().mockResolvedValue({ data: [], error: null });
});
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

it("sends member-scoped heartbeats and publishes only changed or expired presence", async () => {
  const onSync = vi.fn();
  const member = { user_id: "guest", ready_for: null, draft: { ts: 1 }, member: { name: "Cata" } };
  readRows.mockResolvedValueOnce({ data: [member], error: null }).mockResolvedValueOnce({ data: [member], error: null });
  const me = { uid: "guest", name: "Cata", readyFor: null as string | null, draft: { ts: 1 } };
  const lobby = joinLobby("bill", { me: () => me, onSync });
  await vi.advanceTimersByTimeAsync(0);
  expect(rpc).toHaveBeenCalledWith("heartbeat_lobby", {
    p_bill_id: "bill", p_ready_for: null, p_draft: { ts: 1 },
  }, expect.any(AbortSignal));
  expect(readRows).toHaveBeenCalledWith("lobby_presence", expect.objectContaining({ bill_id: "eq.bill" }), expect.any(AbortSignal));
  expect(onSync).toHaveBeenCalledWith([me]);

  me.readyFor = "next";
  lobby.refresh();
  await vi.advanceTimersByTimeAsync(0);
  expect(rpc.mock.lastCall?.[1]).toMatchObject({ p_ready_for: "next" });
  expect(onSync).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(3000);
  expect(onSync).toHaveBeenLastCalledWith([]);
  lobby.stop();
  await vi.advanceTimersByTimeAsync(12_000);
  expect(rpc).toHaveBeenCalledTimes(4);
  expect(rpc.mock.calls[2]?.[2]?.aborted).toBe(true);
  expect(rpc.mock.lastCall?.[1]).toMatchObject({ p_ready_for: null });
  expect(rpc.mock.lastCall?.[2]).toBeUndefined();
});

it("keeps the last presence on failure, reports the stale snapshot and backs off", async () => {
  readRows.mockResolvedValueOnce({ data: [{ user_id: "guest", ready_for: null, draft: {}, member: { name: "Cata" } }], error: null });
  rpc.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: { message: "not a member" } });
  const onSync = vi.fn();
  const onFresh = vi.fn();
  const lobby = joinLobby("bill", { me: () => ({ uid: "guest", name: "Cata", readyFor: null, draft: {} }), onSync, onFresh });
  await vi.advanceTimersByTimeAsync(0);
  expect(onSync).toHaveBeenCalledTimes(1);
  expect(onFresh).toHaveBeenLastCalledWith(true);
  await vi.advanceTimersByTimeAsync(3000);
  expect(onSync).toHaveBeenCalledTimes(1);
  expect(onFresh).toHaveBeenLastCalledWith(false);
  expect(rpc).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(5999);
  expect(rpc).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(1);
  expect(rpc).toHaveBeenCalledTimes(3);
  lobby.stop();
});

it("lets the host read a fresh presence snapshot before starting", async () => {
  const member = { user_id: "guest", ready_for: null, draft: { ts: 1 }, member: { name: "Cata" } };
  const me = { uid: "guest", name: "Cata", readyFor: null as string | null, draft: { ts: 1 } };
  readRows
    .mockResolvedValueOnce({ data: [member], error: null })
    .mockResolvedValueOnce({ data: [], error: null })
    .mockResolvedValueOnce({ data: null, error: { message: "offline" } });
  const onSync = vi.fn();
  const lobby = joinLobby("bill", { me: () => me, onSync });
  await vi.advanceTimersByTimeAsync(0);
  expect(await lobby.sync()).toEqual([]);
  expect(onSync).toHaveBeenLastCalledWith([]);
  expect(await lobby.sync()).toBeNull();
  lobby.stop();
});

it("sends difficulty, fixed amount and coin target parameters on createRound and calls flip_round_coin", async () => {
  rpc.mockResolvedValue({ data: { id: "r1" }, error: null });
  await createRound("bill-1", { game: "reflejos", difficulty: "dificil", kind: "monto", pct: 10, amount: 3500 });
  expect(rpc).toHaveBeenCalledWith("create_game_round", {
    p_bill_id: "bill-1",
    p_game: "reflejos",
    p_castigo_kind: "monto",
    p_castigo_pct: 10,
    p_castigo_amount: 3500,
    p_target_user_id: null,
    p_difficulty: "dificil",
  });

  await createRound("bill-1", { game: "moneda", kind: "none", pct: 10, amount: 2000, target: "u2" });
  expect(rpc).toHaveBeenLastCalledWith("create_game_round", {
    p_bill_id: "bill-1",
    p_game: "moneda",
    p_castigo_kind: "none",
    p_castigo_pct: 10,
    p_castigo_amount: null,
    p_target_user_id: "u2",
    p_difficulty: "normal",
  });

  await flipRoundCoin("r1", "cara");
  expect(rpc).toHaveBeenLastCalledWith("flip_round_coin", { p_round_id: "r1", p_choice: "cara" });
});
