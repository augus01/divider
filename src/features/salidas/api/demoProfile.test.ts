import { beforeEach, expect, it, vi } from "vitest";
import { createDemoProfile } from "./demoProfile";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/infrastructure/http", () => ({ rpc }));

beforeEach(() => {
  rpc.mockReset().mockResolvedValue({ data: null, error: null });
});

it("crea el perfil de prueba con el nombre recibido", async () => {
  await createDemoProfile("Augusto");
  expect(rpc).toHaveBeenCalledWith("create_demo_profile", { p_host_name: "Augusto" });
});

it("traduce el fallo a un mensaje claro", async () => {
  rpc.mockResolvedValue({ data: null, error: { message: "sin red" } });
  await expect(createDemoProfile("Augusto")).rejects.toThrow("No pudimos preparar la demo. Intenta de nuevo.");
});
