import { expect, it } from "vitest";
import { addSpaFallback, SPA_FALLBACK_SOURCE } from "./amplify-manifest.ts";

const apiRoute = {
  source: "^/api(?:/.*)?$",
  target: { kind: "compute", computeName: "default" },
  fallback: { kind: "compute", computeName: "default" },
};
const staticRoute = { source: "^/.*$", target: { kind: "static" }, fallback: { kind: "static" } };

const manifest = () => ({
  version: 1,
  routes: [apiRoute, staticRoute],
  compute: { default: { runtime: "NodeJs-24.x", directory: "compute/default", entrypoint: "index.js" } },
  staticAssets: "static",
});

it("inserta el rewrite SPA antes del catch-all estático, sin tocar el API", () => {
  const patched = addSpaFallback(manifest());
  expect(patched.routes.map((route) => route.source)).toEqual(["^/api(?:/.*)?$", SPA_FALLBACK_SOURCE, "^/.*$"]);
  expect(patched.routes[1]).toEqual({
    source: SPA_FALLBACK_SOURCE,
    target: { kind: "rewrite", targetUri: "/index.html" },
  });
  expect(patched.routes.at(-1)).toEqual(staticRoute);
});

it("es idempotente y falla si falta el catch-all estático", () => {
  const once = addSpaFallback(manifest());
  expect(addSpaFallback(once)).toEqual(once);
  expect(() => addSpaFallback({ ...manifest(), routes: [apiRoute] })).toThrow("static catch-all");
});

it("el rewrite cubre páginas limpias y no archivos con extensión", () => {
  const pattern = new RegExp(SPA_FALLBACK_SOURCE);
  for (const path of ["/", "/salidas", "/demo/salidas", "/b/abc/resumen", "/privacidad"]) {
    expect(pattern.test(path)).toBe(true);
  }
  for (const path of ["/assets/index.js", "/favicon.svg", "/pantallas/qr.png"]) {
    expect(pattern.test(path)).toBe(false);
  }
});
