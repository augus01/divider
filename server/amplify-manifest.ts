import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

type RouteTarget = { kind?: string; targetUri?: string; computeName?: string };
type ManifestRoute = { source: string; target?: RouteTarget; fallback?: RouteTarget; [key: string]: unknown };
export type HostingManifest = {
  version: number;
  routes: ManifestRoute[];
  compute: Record<string, unknown>;
  staticAssets: string;
  [key: string]: unknown;
};

export const SPA_FALLBACK_SOURCE = "^/[^.]*$";
const STATIC_CATCH_ALL = "^/.*$";
const INDEX_FILE = "/index.html";

/** Inserta el rewrite SPA antes del catch-all estático que genera adapter-nodejs. */
export function addSpaFallback(manifest: HostingManifest): HostingManifest {
  const already = manifest.routes.some(
    (route) => route.target?.kind === "rewrite" && route.target.targetUri === INDEX_FILE,
  );
  if (already) return manifest;
  const staticIndex = manifest.routes.findIndex(
    (route) => route.source === STATIC_CATCH_ALL && route.target?.kind === "static",
  );
  if (staticIndex < 0) throw new Error("The deployment manifest has no static catch-all route.");
  const routes = [...manifest.routes];
  routes.splice(staticIndex, 0, {
    source: SPA_FALLBACK_SOURCE,
    target: { kind: "rewrite", targetUri: INDEX_FILE },
  });
  return { ...manifest, routes };
}

async function run() {
  const file = process.argv[2] ?? ".amplify/deployment-manifest.json";
  const manifest = JSON.parse(await readFile(file, "utf8")) as HostingManifest;
  await writeFile(file, `${JSON.stringify(addSpaFallback(manifest), null, 2)}\n`);
  process.stdout.write(`Added SPA fallback route to ${file}\n`);
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) await run();
