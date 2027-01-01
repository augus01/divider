import { beforeEach, expect, it, vi } from "vitest";
import { checkSession, ensureSession } from "./session";

const { api } = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock("@/infrastructure/http", () => ({ api }));
beforeEach(() => api.mockReset());

it("reports no guest on passive visits without creating one", async () => {
  api.mockResolvedValue({ data: { uid: null }, error: null });
  expect(await checkSession()).toEqual({ uid: null, hasDemoProfile: false });
  expect(api.mock.calls).toEqual([["session"]]);
});

it("conserva el indicador de perfil demo que devuelve la sesión", async () => {
  api.mockResolvedValue({ data: { uid: "demo", hasDemoProfile: true }, error: null });
  expect(await checkSession()).toEqual({ uid: "demo", hasDemoProfile: true });
});

it("deduplicates simultaneous guest requests and lets the server reuse the session", async () => {
  api.mockResolvedValue({ data: { uid: "guest" }, error: null });
  expect(await Promise.all([ensureSession(), ensureSession()])).toEqual(["guest", "guest"]);
  expect(api.mock.calls).toEqual([["session/guest", { method: "POST" }]]);
  expect(await ensureSession()).toBe("guest");
  expect(api).toHaveBeenCalledTimes(2);
});

it("reports retryable limits and clears failed requests", async () => {
  api.mockResolvedValueOnce({ data: null, error: { status: 429, message: "rate limited" } })
    .mockResolvedValueOnce({ data: { uid: "guest" }, error: null });
  await expect(ensureSession()).rejects.toThrow("Espera un minuto");
  await expect(ensureSession()).resolves.toBe("guest");
});
