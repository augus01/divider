import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createGroupBill } from "./grupos";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/infrastructure/http", () => ({ rpc }));

beforeEach(() => {
  rpc.mockReset().mockResolvedValue({ data: { id: "b1" }, error: null });
});

afterEach(() => vi.unstubAllGlobals());

it("marca la salida del grupo como demo cuando se crea desde /demo", async () => {
  vi.stubGlobal("location", { pathname: "/demo" });
  await createGroupBill("g1");
  expect(rpc).toHaveBeenCalledWith("create_group_bill", { p_group_id: "g1", p_is_demo: true });
});

it("mantiene la llamada normal fuera de /demo", async () => {
  await createGroupBill("g1");
  expect(rpc).toHaveBeenCalledWith("create_group_bill", { p_group_id: "g1" });
});
