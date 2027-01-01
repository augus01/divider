import { expect, test } from "@playwright/test";

const COLD_LOAD_BUDGET_MS = 1500;

test("carga en frío de una salida dispara sesión, pantalla y datos en paralelo, usa esqueleto y cumple el presupuesto", async ({ page, context }) => {
  // Preparar una salida real con 1 boleta abierta.
  await page.goto("/");
  await page.getByRole("button", { name: "Nueva salida" }).first().click();
  await page.getByLabel("Tu nombre").fill("Augusto");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await page.getByLabel("Nombre de la salida").fill("Café frío");
  await page.getByLabel("Detalle").fill("Americano");
  await page.getByLabel("Monto", { exact: true }).fill("3500");
  await page.getByRole("button", { name: "Listo", exact: true }).click();
  await page.getByLabel("Total impreso en la boleta").fill("3500");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await expect(page.getByRole("heading", { name: "Boletas (1)" })).toBeVisible();
  const billUrl = page.url();

  // 1) Comprobar paralelismo real: retrasando /api/session, los datos de la salida y el chunk Salida ya parten antes de que termine la sesión.
  const parallelPage = await context.newPage();
  const releaseSession = Promise.withResolvers<void>();
  let sessionFinished = false;
  let billsRequestedBeforeSessionFinished = false;
  let salidaChunkRequestedBeforeSessionFinished = false;
  try {
    await parallelPage.addInitScript(() => {
      (window as unknown as { sawLogoLoader: boolean; sawSkeleton: boolean }).sawLogoLoader = false;
      (window as unknown as { sawLogoLoader: boolean; sawSkeleton: boolean }).sawSkeleton = false;
      const check = () => {
        if (document.querySelector(".logo-loader")) (window as unknown as { sawLogoLoader: boolean }).sawLogoLoader = true;
        if (document.querySelector(".screen-skeleton")) (window as unknown as { sawSkeleton: boolean }).sawSkeleton = true;
      };
      new MutationObserver(check).observe(document, { childList: true, subtree: true });
    });

    await parallelPage.route("**/api/session", async (route) => {
      await releaseSession.promise;
      await route.continue();
      sessionFinished = true;
    });
    parallelPage.on("request", (req) => {
      if (req.url().includes("/api/data/bills") && !sessionFinished) billsRequestedBeforeSessionFinished = true;
      if (/\/assets\/Salida-[^/]+\.js$/.test(req.url()) && !sessionFinished) salidaChunkRequestedBeforeSessionFinished = true;
    });

    const nav = parallelPage.goto(billUrl);
    await expect.poll(() => billsRequestedBeforeSessionFinished, { timeout: 5000 }).toBe(true);
    await expect.poll(() => salidaChunkRequestedBeforeSessionFinished, { timeout: 5000 }).toBe(true);
    await expect(parallelPage.locator(".screen-skeleton")).toBeVisible();
    await expect(parallelPage.locator(".logo-loader")).toHaveCount(0);

    releaseSession.resolve();
    await nav;
    await expect(parallelPage.getByRole("heading", { name: "Boletas (1)" })).toBeVisible();
    const flags = await parallelPage.evaluate(() => ({
      sawLogoLoader: (window as unknown as { sawLogoLoader: boolean }).sawLogoLoader,
      sawSkeleton: (window as unknown as { sawSkeleton: boolean }).sawSkeleton,
    }));
    expect(flags.sawLogoLoader).toBe(false);
    expect(flags.sawSkeleton).toBe(true);
  } finally {
    releaseSession.resolve();
    await parallelPage.close();
  }

  // 2) Medición real de carga en frío sin retardos artificiales: debe quedar lista bajo el presupuesto y sin logo girando.
  const coldPage = await context.newPage();
  try {
    await coldPage.addInitScript(() => {
      (window as unknown as { sawLogoLoader: boolean }).sawLogoLoader = false;
      new MutationObserver(() => {
        if (document.querySelector(".logo-loader")) (window as unknown as { sawLogoLoader: boolean }).sawLogoLoader = true;
      }).observe(document, { childList: true, subtree: true });
    });
    const started = performance.now();
    await coldPage.goto(billUrl);
    await expect(coldPage.getByRole("heading", { name: "Boletas (1)" })).toBeVisible();
    const elapsedMs = performance.now() - started;
    expect(elapsedMs).toBeLessThan(COLD_LOAD_BUDGET_MS);
    expect(await coldPage.evaluate(() => (window as unknown as { sawLogoLoader: boolean }).sawLogoLoader)).toBe(false);
  } finally {
    await coldPage.close();
  }
});

test("abrir un enlace QR (#/m/codigo) en frío muestra el formulario sin esperar la sesión ni mostrar logo girando", async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ baseURL });
  const releaseSession = Promise.withResolvers<void>();
  try {
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      (window as unknown as { sawLogoLoader: boolean }).sawLogoLoader = false;
      new MutationObserver(() => {
        if (document.querySelector(".logo-loader")) (window as unknown as { sawLogoLoader: boolean }).sawLogoLoader = true;
      }).observe(document, { childList: true, subtree: true });
    });
    await page.route("**/api/session", async (route) => {
      await releaseSession.promise;
      await route.fulfill({ json: { uid: null } });
    });

    const started = performance.now();
    await page.goto("/#/m/A1B2C3");
    await expect(page.getByRole("heading", { name: "Súmate a la salida" })).toBeVisible();
    const elapsedMs = performance.now() - started;
    expect(page.getByText("Código A1B2C3", { exact: true })).toBeVisible();
    expect(elapsedMs).toBeLessThan(COLD_LOAD_BUDGET_MS);
    expect(await page.evaluate(() => (window as unknown as { sawLogoLoader: boolean }).sawLogoLoader)).toBe(false);
  } finally {
    releaseSession.resolve();
    await ctx.close();
  }
});
