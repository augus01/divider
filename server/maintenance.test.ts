import { createServer } from "node:http";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { logRequestError } from "./error-log.ts";
import { handle } from "./handler.ts";
import { isValidMaintenanceToken, maybeRunHourlyPurge, runPurge } from "./maintenance.ts";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), remove: vi.fn() }));
vi.mock("@aws-amplifygen3/backend-client-js", () => ({ createClient: () => ({ rpc: mocks.rpc }) }));
vi.mock(import("./receipts/services.ts"), async (importOriginal) => ({
  ...await importOriginal(),
  receiptServices: () => ({ remove: mocks.remove, put: vi.fn(), get: vi.fn(), transcribe: vi.fn() }),
}));

const app = createServer(handle);
const config = { url: "http://127.0.0.1:3001", key: "hpk_v1.local" };
const token = "fixture-maintenance-token";
let url: string;

beforeAll(async () => {
  await new Promise<void>((resolve) => { app.listen(0, "127.0.0.1", resolve); });
  const address = app.address();
  if (!address || typeof address === "string") throw new Error("Missing test server port");
  url = `http://127.0.0.1:${address.port}/api/maintenance/purge`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => { app.close(() => resolve()); });
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("AMPLIFY_BACKEND_URL", config.url);
  vi.stubEnv("AMPLIFY_BACKEND_PUBLISHABLE_KEY", config.key);
  mocks.rpc.mockResolvedValue({ data: [], error: null });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it.each([
  [undefined, token],
  [token, undefined],
  [token, "wrong-maintenance-token"],
])("oculta la ruta sin un token válido", async (expected, provided) => {
  vi.stubEnv("MAINTENANCE_TOKEN", expected);
  vi.stubEnv("AMPLIFY_BACKEND_URL", undefined);
  const res = await globalThis.fetch(url, { method: "POST", headers: provided ? { "x-maintenance-token": provided } : {} });
  expect(res.status).toBe(404);
  expect(await res.json()).toEqual({ error: "Ruta no disponible." });
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it.each(["x-maintenance-token", "authorization"])("autoriza la purga con %s", async (header) => {
  vi.stubEnv("MAINTENANCE_TOKEN", token);
  const res = await globalThis.fetch(url, {
    method: "POST", headers: { [header]: header === "authorization" ? `Bearer ${token}` : token },
  });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true, deletedPhotos: 0 });
  expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("run_purge_expired", { p_force: true });
  expect(mocks.remove).not.toHaveBeenCalled();
});

it("compara el token por bytes y rechaza valores vacíos", () => {
  expect(isValidMaintenanceToken(undefined, token)).toBe(false);
  expect(isValidMaintenanceToken(token, "")).toBe(false);
  expect(isValidMaintenanceToken("", "")).toBe(false);
  expect(isValidMaintenanceToken("é", "a")).toBe(false);
  expect(isValidMaintenanceToken("a", "b")).toBe(false);
  expect(isValidMaintenanceToken("é", "é")).toBe(true);
});

it("confirma solo las fotos borradas aunque falle una eliminación", async () => {
  mocks.rpc.mockResolvedValueOnce({ data: ["primera", "segunda", "tercera"], error: null });
  mocks.remove.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("S3 no disponible")).mockResolvedValueOnce(undefined);
  expect(await runPurge(config, false)).toEqual({ deletedPhotos: 2 });
  expect(mocks.remove.mock.calls).toEqual([["primera"], ["segunda"], ["tercera"]]);
  expect(mocks.rpc.mock.calls).toEqual([
    ["run_purge_expired", { p_force: false }],
    ["ack_deleted_photos", { p_keys: ["primera", "tercera"] }],
  ]);
});

it("no reintenta en cada lectura si falla la purga en segundo plano", () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(10_000);
  mocks.rpc.mockRejectedValue(new Error("Error de base de datos"));
  maybeRunHourlyPurge(config);
  maybeRunHourlyPurge(config);
  now.mockReturnValue(3_610_000);
  maybeRunHourlyPurge(config);
  expect(mocks.rpc.mock.calls).toEqual([
    ["run_purge_expired", { p_force: false }],
    ["run_purge_expired", { p_force: false }],
  ]);
});

it("omite tokens y datos de pago en el error de mantenimiento y el registro genérico", async () => {
  vi.stubEnv("MAINTENANCE_TOKEN", token);
  vi.stubEnv("AMPLIFY_ENVIRONMENT_NAME", "preview");
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const error = new Error(`payout_details: titular de prueba, cuenta 424242, token ${token}`);
  mocks.rpc.mockRejectedValue(error);
  const res = await globalThis.fetch(url, { method: "POST", headers: { "x-maintenance-token": token } });
  expect(res.status).toBe(503);
  expect(await res.json()).toEqual({ error: "No pudimos completar el borrado. Intenta de nuevo." });
  expect(log).not.toHaveBeenCalled();

  const detail = logRequestError("api.unhandled", "POST", "/api/maintenance/purge", error);
  expect(detail.message).toBe("Unrecognized error message omitted");
  expect(JSON.stringify(log.mock.calls)).not.toMatch(/titular de prueba|424242|fixture-maintenance-token/);
});
