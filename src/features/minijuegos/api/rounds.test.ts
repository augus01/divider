import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { joinLobby } from "./rounds";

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
  expect(rpc).toHaveBeenCalledTimes(3);
  expect(rpc.mock.lastCall?.[2].aborted).toBe(true);
});

it("clears stale presence on failure and backs off", async () => {
  readRows.mockResolvedValueOnce({ data: [{ user_id: "guest", ready_for: null, draft: {}, member: { name: "Cata" } }], error: null });
  rpc.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: { message: "not a member" } });
  const onSync = vi.fn();
  const lobby = joinLobby("bill", { me: () => ({ uid: "guest", name: "Cata", readyFor: null, draft: {} }), onSync });
  await vi.advanceTimersByTimeAsync(3000);
  expect(onSync).toHaveBeenLastCalledWith([]);
  await vi.advanceTimersByTimeAsync(5999);
  expect(rpc).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(1);
  expect(rpc).toHaveBeenCalledTimes(3);
  lobby.stop();
});
