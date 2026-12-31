import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DependencyList, EffectCallback, SetStateAction } from "react";
import { clearTableCache, prefetchTable, useTable } from "./useTable";

// Run effects and state updates without a DOM; all network I/O is mocked.
function renderHook(hook: typeof useTable, billId = "a") {
  const slots: unknown[] = [];
  const cleanups = new Map<number, () => void>();
  let effects: (() => void)[];
  let index: number;

  function useMemo<T>(factory: () => T, deps: DependencyList) {
    const i = index++;
    const prev = slots[i] as { value: T; deps: DependencyList } | undefined;
    if (prev && deps.every((dep, j) => Object.is(dep, prev.deps[j]))) return prev.value;
    const value = factory();
    slots[i] = { value, deps };
    return value;
  }

  hooks = {
    useMemo,
    useCallback: (fn, deps) => useMemo(() => fn, deps),
    useRef: (current) => useMemo(() => ({ current }), []),
    useState: <T>(initial: T) => {
      const i = index++;
      if (!(i in slots)) slots[i] = initial;
      return [slots[i] as T, (value: SetStateAction<T>) => {
        slots[i] = typeof value === "function" ? (value as (prev: T) => T)(slots[i] as T) : value;
      }];
    },
    useEffect: (fn, deps) => {
      const i = index;
      useMemo(() => effects.push(() => {
        cleanups.get(i)?.();
        const cleanup = fn();
        if (cleanup) cleanups.set(i, cleanup);
      }), deps);
    },
  };

  function render(id = billId) {
    billId = id;
    index = 0;
    effects = [];
    const result = hook(id);
    effects.forEach((commit) => commit());
    return result;
  }

  const initial = render();
  return { initial, render, unmount: () => cleanups.forEach((cleanup) => cleanup()) };
}

let hooks: {
  useMemo: <T>(factory: () => T, deps: DependencyList) => T;
  useCallback: <T>(fn: T, deps: DependencyList) => T;
  useRef: <T>(current: T) => { current: T };
  useState: <T>(initial: T) => [T, (value: SetStateAction<T>) => void];
  useEffect: (fn: EffectCallback, deps: DependencyList) => void;
};

vi.mock("react", () => ({
  useMemo: (...args: Parameters<typeof hooks.useMemo>) => hooks.useMemo(...args),
  useCallback: (...args: Parameters<typeof hooks.useCallback>) => hooks.useCallback(...args),
  useRef: (...args: Parameters<typeof hooks.useRef>) => hooks.useRef(...args),
  useState: (...args: Parameters<typeof hooks.useState>) => hooks.useState(...args),
  useEffect: (...args: Parameters<typeof hooks.useEffect>) => hooks.useEffect(...args),
}));

type Relation = "bills" | "bill_members" | "receipts" | "items" | "claims";
type Response = { data: unknown; error?: { message: string } };
const queries: { table: Relation; filter: string; signal?: AbortSignal }[] = [];
const queued: Partial<Record<Relation, Promise<Response>>> = {};

vi.mock("@/infrastructure/http", () => ({
  readRows: (table: Relation, query: Record<string, string>, signal?: AbortSignal) => {
    const filter = query[table === "bills" ? "id" : "bill_id"];
    queries.push({ table, filter, signal });
    const response = queued[table] ?? Promise.resolve({ data: table === "bills" ? [{ id: filter.slice(3) }] : [] });
    delete queued[table];
    return response;
  },
}));

function defer(table: Relation) {
  let resolve: (response: Response) => void = () => undefined;
  queued[table] = new Promise((done) => { resolve = done; });
  return resolve;
}

const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
const tablesQueried = () => queries.map(({ table }) => table);
const allTables = ["bills", "bill_members", "receipts", "items", "claims"];

beforeEach(() => {
  vi.useFakeTimers();
  clearTableCache();
  queries.length = 0;
  for (const table of Object.keys(queued)) delete queued[table as Relation];
});
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

describe("useTable", () => {
  it("shows the known table on the first render of the next screen and refreshes it behind", async () => {
    const first = renderHook(useTable);
    await tick();
    first.render().setData((current) => current && { ...current, claims: [{ item_id: "i", user_id: "u", bill_id: "a", shares: 1 }] });
    first.render();
    first.unmount();

    queries.length = 0;
    const next = renderHook(useTable);
    expect(next.initial.data?.claims).toHaveLength(1);
    expect(tablesQueried()).toEqual(allTables);
    await tick();
    expect(next.render().data?.claims).toEqual([]);
    expect(renderHook(useTable, "b").initial.data).toBeNull();
  });

  it("opens a prefetched table without loading and keeps nothing from a failed prefetch", async () => {
    defer("items")({ data: null, error: { message: "offline" } });
    expect(await prefetchTable("a")).toBe("No pudimos cargar la salida. Intenta de nuevo.");
    expect(renderHook(useTable).initial.data).toBeNull();
    expect(await prefetchTable("b")).toBeNull();
    expect(renderHook(useTable, "b").initial.data?.bill.id).toBe("b");
  });

  it("reuses an in-flight prefetch without issuing duplicate queries", async () => {
    const resolveBills = defer("bills");
    const boot = prefetchTable("a");
    expect(tablesQueried()).toEqual(allTables);
    const view = renderHook(useTable, "a");
    expect(tablesQueried()).toEqual(allTables);
    resolveBills({ data: [{ id: "a" }] });
    await boot;
    await tick();
    expect(view.render().data?.bill.id).toBe("a");
    expect(view.render().error).toBeNull();
    expect(tablesQueried()).toEqual(allTables);
    view.unmount();
  });

  it("polls only the current bill, preserves unchanged values and detects deleted rows", async () => {
    const view = renderHook(useTable);
    expect(view.initial.data).toBeNull();
    await tick();
    const initial = view.render().data;
    queries.length = 0;
    await tick(4999);
    expect(queries).toEqual([]);
    await tick(1);
    expect(view.render().data).toBe(initial);
    expect(tablesQueried()).toEqual(allTables);
    expect(queries.every(({ filter }) => filter === "eq.a")).toBe(true);

    defer("claims")({ data: [{ item_id: "i", shares: 1 }] });
    await tick(5000);
    expect(view.render().data?.claims).toEqual([{ item_id: "i", shares: 1 }]);
    await tick(5000);
    expect(view.render().data?.claims).toEqual([]);
  });

  it.each([
    { data: [{ shares: 1 }] },
    { data: null, error: { message: "stale failure" } },
  ])("ignores an older polling result after an immediate reload (%j)", async (stale) => {
    const oldClaims = defer("claims");
    const view = renderHook(useTable);
    await tick();
    defer("claims")({ data: [{ shares: 2 }] });
    await view.render().reload();
    oldClaims(stale);
    await tick();
    expect(view.render().data).toEqual({ bill: { id: "a" }, members: [], receipts: [], items: [], claims: [{ shares: 2 }] });
    expect(view.render().error).toBeNull();
  });

  it("backs off on failure, keeps optimistic data for failed reads and recovers", async () => {
    const view = renderHook(useTable);
    await tick();
    const optimistic = [{ item_id: "item", user_id: "person", bill_id: "a", shares: 1 }];
    view.render().setData((current) => current && { ...current, claims: optimistic });
    defer("claims")({ data: null, error: { message: "claims unavailable" } });
    await tick(5000);
    expect(view.render().error).toBe("No pudimos actualizar la salida. Intenta de nuevo.");
    expect(view.render().data?.claims).toBe(optimistic);

    queries.length = 0;
    await tick(9999);
    expect(queries).toEqual([]);
    defer("claims")({ data: optimistic });
    await tick(1);
    expect(tablesQueried()).toEqual(allTables);
    expect(view.render().error).toBeNull();
    expect(view.render().data?.claims).toBe(optimistic);
  });

  it("rejects a bill not visible to this session", async () => {
    defer("bills")({ data: [] });
    const view = renderHook(useTable);
    await tick();
    expect(view.render().data).toBeNull();
    expect(view.render().error).toBe("No pudimos actualizar la salida. Intenta de nuevo.");
  });

  it("cancels queued and in-flight updates on bill changes and unmount", async () => {
    const slowA = defer("bills");
    const view = renderHook(useTable);
    const [{ signal: signalA }] = queries;
    await tick();
    expect(view.render("b").data).toBeNull();
    expect(signalA?.aborted).toBe(true);
    queries.length = 0;
    slowA({ data: null, error: { message: "old bill error" } });
    await view.initial.reload();
    await tick(50);
    expect(queries).toEqual([]);
    expect(view.render().data?.bill.id).toBe("b");
    expect(view.render().error).toBeNull();

    const slowB = defer("bills");
    const reload = view.render().reload();
    const [{ signal: signalB }] = queries;
    view.unmount();
    expect(signalB?.aborted).toBe(true);
    queries.length = 0;
    slowB({ data: [{ id: "stale" }] });
    await reload;
    await tick(3000);
    expect(queries).toEqual([]);
    expect(view.render().data?.bill.id).toBe("b");
  });
});
