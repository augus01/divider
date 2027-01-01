import { afterEach, expect, it, vi } from "vitest";
import { appHref, go, goDemo, replace } from "./navigation";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("arma URLs limpias conservando el prefijo /demo", () => {
  expect(appHref("/salidas", false)).toBe("/salidas");
  expect(appHref("/salidas", true)).toBe("/demo/salidas");
  expect(appHref("/b/1/resumen", true)).toBe("/demo/b/1/resumen");
  expect(appHref("/", false)).toBe("/");
  expect(appHref("/", true)).toBe("/demo/salidas");
  expect(appHref("/demo/b/1", false)).toBe("/demo/b/1");
  expect(appHref("https://example.com/x", true)).toBe("https://example.com/x");
  expect(appHref("#ocasiones", true)).toBe("#ocasiones");
});

it("navega con history y avisa con popstate", () => {
  const pushState = vi.fn();
  const replaceState = vi.fn();
  const dispatchEvent = vi.fn();
  vi.stubGlobal("location", { pathname: "/demo/salidas", search: "", hash: "", href: "http://localhost/demo/salidas" });
  vi.stubGlobal("history", { pushState, replaceState });
  vi.stubGlobal("window", { dispatchEvent });
  vi.stubGlobal("PopStateEvent", class { type = "popstate"; });

  go("/b/1/resumen");
  expect(pushState).toHaveBeenCalledWith(null, "", "/demo/b/1/resumen");
  expect(dispatchEvent).toHaveBeenCalledWith(expect.objectContaining({ type: "popstate" }));

  replace("/b/2");
  expect(replaceState).toHaveBeenCalledWith(null, "", "/demo/b/2");

  goDemo();
  expect(location.href).toBe("/demo/salidas");
});
