import { expect, test } from "@playwright/test";

test("requests the ranking chunk only when opening the ranking", async ({ page }) => {
  const user = { id: "fixture-host", aud: "authenticated", app_metadata: {}, user_metadata: {} };
  const bill = { id: "fixture-bill", code: "ABC123", host_id: user.id, status: "open", currency: "CLP", total: 0 };
  await page.route("**/auth/v1/signup", (route) => route.fulfill({
    json: { user, access_token: "fixture", refresh_token: "fixture", expires_in: 3600, token_type: "bearer" },
  }));
  await page.route("**/rest/v1/**", (route) => {
    const table = new URL(route.request().url()).pathname.split("/").at(-1);
    const rows = table === "bills" ? bill : table === "bill_members" ? [{ user_id: user.id, name: "Cata" }] : [];
    return route.fulfill({ json: rows });
  });
  await page.routeWebSocket("**/realtime/v1/websocket?*", () => {});

  const rankingChunk = /\/assets\/Ranking-[^/]+\.js$/;
  const release = Promise.withResolvers<void>();
  let requests = 0;
  await page.route(rankingChunk, async (route) => {
    requests += 1;
    await release.promise;
    await route.continue();
  });

  try {
    await page.goto("/#/como-funciona");
    await expect(page.getByRole("heading", { name: /La cuenta es de todos/ })).toBeVisible();
    expect(requests).toBe(0);

    const chunkResponse = page.waitForResponse(rankingChunk);
    await page.evaluate((id) => { location.hash = `/b/${id}/minijuegos`; }, bill.id);
    await expect(page.getByRole("status")).toHaveText("Cargando pantalla…");
    release.resolve();

    expect((await chunkResponse).ok()).toBe(true);
    expect(requests).toBe(1);
    await expect(page.getByRole("heading", { name: "Ranking" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ir a minijuegos" })).toHaveCount(0);
  } finally {
    release.resolve();
  }
});

test("a failed table load says so and can be retried on every table screen", async ({ page }) => {
  const user = { id: "fixture-host", aud: "authenticated", app_metadata: {}, user_metadata: {} };
  const bill = { id: "fixture-bill", code: "ABC123", host_id: user.id, status: "open", currency: "CLP", total: 0 };
  let failing = true;
  await page.route("**/auth/v1/signup", (route) => route.fulfill({
    json: { user, access_token: "fixture", refresh_token: "fixture", expires_in: 3600, token_type: "bearer" },
  }));
  await page.route("**/rest/v1/**", (route) => {
    if (failing) return route.fulfill({ status: 400, json: { message: "offline" } });
    const table = new URL(route.request().url()).pathname.split("/").at(-1);
    return route.fulfill({ json: table === "bills" ? bill : table === "bill_members" ? [{ user_id: user.id, name: "Cata" }] : [] });
  });
  await page.routeWebSocket("**/realtime/v1/websocket?*", () => {});

  await page.goto("/");
  for (const path of ["", "/qr", "/ronda", "/reflejos", "/ranking"]) {
    failing = true;
    // Cada pantalla parte sin la mesa guardada en memoria.
    await page.goto("about:blank");
    await page.goto(`/#/b/${bill.id}${path}`);
    await expect(page.getByRole("alert")).toHaveText("No pudimos cargar la salida. Intenta de nuevo.");
    failing = false;
    await page.getByRole("button", { name: "Reintentar" }).click();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(page.getByRole("heading").first()).toBeVisible();
  }
});
