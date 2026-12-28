import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { cruise, type IConfiguration } from "dependency-cruiser";
import { afterEach, expect, it } from "vitest";

const { forbidden } = createRequire(import.meta.url)("../.dependency-cruiser.cjs") as IConfiguration;
const supabase = "src/infrastructure/supabase.ts";
let root: string | undefined;

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = undefined;
});

/** Arma un proyecto mínimo donde cada archivo importa los que se le indican y devuelve las reglas que rompe. */
async function violations(files: Record<string, string[]>) {
  root = mkdtempSync(join(tmpdir(), "divider-capas-"));
  const targets = Object.values(files).flat();
  for (const file of new Set([...targets, ...Object.keys(files)])) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    const imports = (files[file] ?? []).map((target, i) => `import { x as x${i} } from "${"../".repeat(file.split("/").length - 1)}${target}";`);
    const used = imports.map((_, i) => `x${i}`).join(", ");
    writeFileSync(join(root, file), `${imports.join("\n")}\nexport const x: unknown = [${used}];\n`);
  }
  const { output } = await cruise(["src"], {
    baseDir: root, validate: true, ruleSet: { forbidden }, parser: "swc", tsPreCompilationDeps: true,
    enhancedResolveOptions: { extensions: [".ts", ".tsx"] },
  });
  if (typeof output === "string") throw new Error(output);
  expect(output.summary.totalCruised).toBeGreaterThan(1);
  return output.summary.violations.map(({ rule }) => rule.name);
}

it("acepta el camino permitido", async () => {
  expect(await violations({
    "src/app/App.tsx": ["src/features/mesa/screens/Mesa.tsx", "src/features/cuenta/index.ts"],
    "src/features/mesa/screens/Mesa.tsx": ["src/components/Logo.tsx", "src/features/cuenta/index.ts", "src/shared/format.ts"],
    "src/features/cuenta/index.ts": ["src/features/cuenta/api/bills.ts"],
    "src/features/cuenta/api/bills.ts": [supabase],
  })).toEqual([]);
});

it.each([
  ["shared-sin-dependencias-internas", "src/shared/a.ts", "src/components/b.tsx"],
  ["infraestructura-no-sube", supabase, "src/features/mesa/index.ts"],
  ["components-sin-dominio", "src/components/a.tsx", "src/features/mesa/index.ts"],
  ["features-no-importan-app", "src/features/mesa/screens/a.tsx", "src/app/App.tsx"],
  ["features-solo-por-index", "src/features/mesa/screens/a.tsx", "src/features/cuenta/domain/split.ts"],
  ["app-solo-pantallas", "src/app/App.tsx", "src/features/cuenta/domain/split.ts"],
  ["index-sin-pantallas", "src/features/mesa/index.ts", "src/features/mesa/screens/Mesa.tsx"],
  ["supabase-solo-en-api", "src/features/mesa/screens/Mesa.tsx", supabase],
  ["domain-puro", "src/features/mesa/domain/a.ts", "src/features/mesa/hooks/useMesa.ts"],
])("%s rechaza su importación prohibida", async (rule, from, to) => {
  expect(await violations({ [from]: [to] })).toContain(rule);
});

it("sin-ciclos rechaza dos archivos que se importan entre sí", async () => {
  expect(await violations({ "src/shared/a.ts": ["src/shared/b.ts"], "src/shared/b.ts": ["src/shared/a.ts"] })).toContain("sin-ciclos");
});
