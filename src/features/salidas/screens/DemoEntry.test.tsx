import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { DemoEntry } from "./DemoEntry";

it("pide el nombre para entrar a la demo", () => {
  const html = renderToStaticMarkup(createElement(DemoEntry, { onSession: () => {} }));
  expect(html).toContain("¿Cómo te llamas?");
  expect(html).toContain("Tu nombre");
  expect(html).toContain("Continuar");
});
