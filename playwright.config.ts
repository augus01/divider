import { readFileSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:4173";
const config = new URL("./amplify.local.json", import.meta.url);
const readEndpoint = () => {
  try { return (JSON.parse(readFileSync(config, "utf8")) as { local?: { endpoint?: string } }).local?.endpoint; }
  catch { return undefined; }
};
const apiURL = new URL(process.env.AMPLIFY_BACKEND_URL ?? readEndpoint() ?? "http://127.0.0.1:3001");
if (!["localhost", "127.0.0.1"].includes(apiURL.hostname)) {
  throw new Error("Playwright requires a local Amplify Gen 3 stack.");
}

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  forbidOnly: !!process.env.CI,
  use: {
    baseURL,
    trace: "retain-on-failure",
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort",
    url: baseURL,
    env: { AMPLIFY_BACKEND_URL: apiURL.href, AMPLIFY_BACKEND_PUBLISHABLE_KEY: "hpk_v1.local", DIVIDER_LOCAL_RECEIPTS: "1" },
  },
});
