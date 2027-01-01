import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { Brand } from "./Logo";

afterEach(() => vi.unstubAllGlobals());

it("el logo vuelve al landing normal también desde una pantalla de demo", () => {
  vi.stubGlobal("location", { pathname: "/demo/salidas" });
  const html = renderToStaticMarkup(createElement(Brand));
  expect(html).toContain('href="/"');
  expect(html).not.toContain('href="/demo/salidas"');
});
