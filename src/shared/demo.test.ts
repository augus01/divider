import { afterEach, expect, it, vi } from "vitest";
import { DEMO_HEADER, DEMO_PATH, isDemoLocation, isDemoPath } from "./demo";

afterEach(() => vi.unstubAllGlobals());

it("reconoce solo /demo y sus subrutas", () => {
  expect(DEMO_PATH).toBe("/demo");
  expect(DEMO_HEADER).toBe("x-divider-demo");
  expect(isDemoPath("/demo")).toBe(true);
  expect(isDemoPath("/demo/salidas")).toBe(true);
  expect(isDemoPath("/democracia")).toBe(false);
  expect(isDemoPath("/")).toBe(false);
});

it("lee el modo demo desde location solo si existe", () => {
  expect(isDemoLocation()).toBe(false);
  vi.stubGlobal("location", { pathname: "/demo" });
  expect(isDemoLocation()).toBe(true);
});
