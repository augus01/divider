import { globSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

const SHORTCUT = /(?:\/\/|\/\*|^\s*\*|\s--\s).*?(?<![\p{L}\p{N}_])(?:TODO|FIXME|XXX|HACK|[Ww]orkaround|[Pp]or ahora|[Mm]ientras tanto)(?![\p{L}\p{N}_])/u;

it("ningún comentario justifica un atajo ni deja trabajo pendiente", () => {
  const files = globSync("{src,server,e2e,migrations}/**/*.{ts,tsx,sql}");
  expect(files.length).toBeGreaterThan(0);
  const found = files.flatMap((file) =>
    readFileSync(file, "utf8").split("\n").flatMap((line, i) => (SHORTCUT.test(line) ? [`${file}:${i + 1} ${line.trim()}`] : [])));
  expect(found, "Corrige la causa o abre un issue, y quita el comentario (ADR 04).").toEqual([]);
});

it("distingue la marca TODO de la palabra «todo»", () => {
  expect(SHORTCUT.test("// TODO: arreglar")).toBe(true);
  expect(SHORTCUT.test("// se guarda todo junto")).toBe(false);
});
