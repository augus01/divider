import { afterEach, expect, it, vi } from "vitest";
import { api, photo, readRows, writeData } from "./http";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("encodes scoped queries and uses same-origin cookies", async () => {
  const fetcher = vi.fn().mockResolvedValue(Response.json([{ id: "a" }]));
  vi.stubGlobal("fetch", fetcher);
  const signal = new AbortController().signal;
  expect(await readRows("bills", { id: "eq.a", select: "id,host_id" }, signal))
    .toEqual({ data: [{ id: "a" }], error: null });
  expect(fetcher).toHaveBeenCalledWith("/api/data/bills?id=eq.a&select=id%2Chost_id", { credentials: "same-origin", signal });
});

it("accepts minimal mutations with no response body", async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response(null, { status: 201 }));
  vi.stubGlobal("fetch", fetcher);
  expect(await writeData("claims", { shares: 1 })).toEqual({ data: null, error: null });
  expect(fetcher).toHaveBeenCalledWith("/api/data/claims", expect.objectContaining({ method: "POST", body: '{"shares":1}' }));
});

it("keeps structured server failures and reports a network failure", async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ message: "claims changed", code: "PT409", details: "[]" }, { status: 409 }))
    .mockRejectedValueOnce(new Error("Failed to fetch"));
  vi.stubGlobal("fetch", fetcher);
  expect(await writeData("rpc/close_bill", {})).toEqual({
    data: null, error: { status: 409, message: "claims changed", code: "PT409", details: "[]" },
  });
  expect(await readRows("bills", {})).toEqual({ data: null, error: { message: "Failed to fetch" } });
});

it("returns the bytes of a private receipt response", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("image", { headers: { "Content-Type": "image/jpeg" } })));
  const { data, error } = await photo("receipts/bill/first/picture");
  expect(error).toBeNull();
  expect(data?.type).toBe("image/jpeg");
  expect(await data?.text()).toBe("image");
});

it.each([
  ["45", 45_000],
  ["Tue, 29 Dec 2026 05:53:45 GMT", 45_000],
  ["invalid", undefined],
  [null, undefined],
])("reports Retry-After %j for throttled reads", async (header, retryAfterMs) => {
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-29T05:53:00Z"));
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('{"code":"THROTTLED"}', {
    status: 429, headers: header ? { "retry-after": header } : undefined,
  })));
  await expect(readRows("items", {})).resolves.toMatchObject({
    data: null, error: { status: 429, code: "THROTTLED", retryAfterMs },
  });
});

it("agrega la cabecera demo solo cuando el pathname es /demo", async () => {
  vi.stubGlobal("location", { pathname: "/demo" });
  const fetcher = vi.fn().mockResolvedValue(Response.json({ uid: "demo" }));
  vi.stubGlobal("fetch", fetcher);

  await api("session");
  expect(fetcher).toHaveBeenCalledWith("/api/session", expect.objectContaining({
    credentials: "same-origin", headers: { "X-Divider-Demo": "1" },
  }));

  await photo("receipts/bill/first/photo");
  expect(fetcher).toHaveBeenLastCalledWith("/api/receipts/bill/first/photo", expect.objectContaining({
    credentials: "same-origin", headers: { "X-Divider-Demo": "1" },
  }));
});
