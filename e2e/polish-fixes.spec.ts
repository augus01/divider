import { expect, test, type Locator, type Page } from "@playwright/test";

const SAMPLE_PNG = {
  name: "boleta.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAP0lEQVR4AexROQoAMAhL/P+f286B1iEWHAxkEMEcxjIRMNHwAEmQd2ri+gjnKXjxvwNVyOb6DjJF3Y8DwO5gAwAA//8sXAUwAAAABklEQVQDADuLV+Fe3/nSAAAAAElFTkSuQmCC",
    "base64",
  ),
};

async function lineCount(locator: Locator): Promise<number> {
  return locator.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const tops = new Set(Array.from(range.getClientRects()).map((r) => Math.round(r.top)));
    return tops.size;
  });
}

function tableNav(page: Page) {
  return page.getByRole("navigation", { name: "Navegación de la salida" });
}

async function openTab(page: Page, name: "Boletas" | "Resumen" | "Juegos" | "QR") {
  const bubble = tableNav(page).getByRole("link", { name });
  await bubble.click();
  await expect(bubble).toHaveAttribute("aria-current", "page");
}

test("landing en computador mantiene Nueva salida, Demo y Mis salidas en una sola línea sin desborde", async ({ page }) => {
  await page.goto("/");
  for (const width of [900, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    const navMisSalidas = page.locator(".nav-desktop").getByRole("link", { name: "Mis salidas" });
    const navCodigo = page.locator(".nav-desktop").getByRole("link", { name: "Tengo un código" });
    expect(await lineCount(navMisSalidas)).toBe(1);
    expect(await lineCount(navCodigo)).toBe(1);

    const hero = page.locator(".hero-ctas");
    const nueva = hero.getByRole("button", { name: "Nueva salida" });
    const demo = hero.getByRole("button", { name: "Demo", exact: true });
    const verSalidas = hero.getByRole("link", { name: "Ver mis salidas" });

    for (const cta of [nueva, demo, verSalidas]) {
      await expect(cta).toBeVisible();
      expect(await lineCount(cta)).toBe(1);
    }
    const [bNueva, bDemo, bSalidas] = await Promise.all([nueva.boundingBox(), demo.boundingBox(), verSalidas.boundingBox()]);
    expect(Math.abs(bNueva!.y - bDemo!.y)).toBeLessThanOrEqual(2);
    expect(Math.abs(bDemo!.y - bSalidas!.y)).toBeLessThanOrEqual(2);
    expect(bDemo!.x).toBeGreaterThanOrEqual(bNueva!.x + bNueva!.width);
    expect(bSalidas!.x).toBeGreaterThanOrEqual(bDemo!.x + bDemo!.width);
  }

  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("Resumen muestra una sola lista de integrantes y una única explicación de saldo propio en Transferencias", async ({ page, browser, baseURL }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nueva salida" }).first().click();
  await page.getByLabel("Tu nombre").fill("Ana");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("link", { name: "Partes iguales, solo con el total" }).click();
  await page.getByLabel("Nombre de la salida").fill("Asado");
  await page.getByLabel("Total de la boleta").fill("16000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  const code = (await page.locator(".qr-code").textContent())?.trim() ?? "";

  const contexts = await Promise.all(["Diego", "Sofi", "Benja"].map(() => browser.newContext({ baseURL })));
  try {
    const [diego, sofi, benja] = await Promise.all(contexts.map((c) => c.newPage()));
    for (const [guest, name] of [[diego, "Diego"], [sofi, "Sofi"], [benja, "Benja"]] as const) {
      await guest.goto(`/#/m/${code}`);
      await guest.getByLabel("Tu nombre").fill(name);
      await guest.getByRole("button", { name: "Entrar", exact: true }).click();
      await expect(guest.getByRole("heading", { name: "Partes iguales" })).toBeVisible();
    }

    await page.getByRole("button", { name: "Ir a la salida" }).click();
    await openTab(page, "Resumen");

    // Una sola lista de integrantes (sin tira duplicada de fichas .members-strip).
    await expect(page.locator(".members-strip")).toHaveCount(0);
    await expect(page.getByText(/^En esta salida/)).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Cada uno debe" }).locator(".debe-row")).toHaveCount(4);

    // En Transferencias, la línea "Pagaste $16.000..." aparece una sola vez y no repetida en las 3 transferencias.
    const transfers = page.getByRole("group", { name: "Transferencias" });
    await expect(transfers.locator(".transfer")).toHaveCount(3);
    await expect(transfers.locator(".transfer-item[open]")).toHaveCount(0);
    for (const line of await transfers.locator(".transfer-line").all()) await line.click();
    await expect(transfers.locator(".transfer-item[open]")).toHaveCount(3);
    const fullText = await transfers.innerText();
    expect(fullText.match(/Pagaste \$16\.000/g)).toHaveLength(1);
    expect(fullText).toContain("La parte de Diego es $4.000");
    expect(fullText).toContain("La parte de Sofi es $4.000");
    expect(fullText).toContain("La parte de Benja es $4.000");

    // Como invitado, también aparece una sola lista de integrantes y una explicación por persona.
    await openTab(diego, "Resumen");
    await expect(diego.getByRole("region", { name: "Cada uno debe" }).locator(".debe-row")).toHaveCount(4, { timeout: 10_000 });
    await expect(diego.locator(".members-strip")).toHaveCount(0);
    const diegoTransfers = diego.getByRole("group", { name: "Transferencias" });
    await expect(diegoTransfers.locator(".transfer-item[open]")).toHaveCount(0);
    for (const line of await diegoTransfers.locator(".transfer-line").all()) await line.click();
    const diegoText = await diegoTransfers.innerText();
    expect(diegoText.match(/Tu parte es \$4\.000/g)).toHaveLength(1);
    expect(diegoText.match(/Ana pagó \$16\.000/g)).toHaveLength(1);
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
  }
});

test("estados de error: sin conexión con Reintentar, Bedrock que falla + misma foto, sesión vencida 401 y doble toque", async ({ page }) => {
  // 1) Doble toque en Nueva salida crea exactamente 1 salida.
  let createBillCalls = 0;
  const releaseCreate = Promise.withResolvers<void>();
  await page.route("**/api/data/rpc/create_bill", async (route) => {
    createBillCalls += 1;
    await releaseCreate.promise;
    await route.continue();
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Nueva salida" }).first().click();
  await page.getByLabel("Tu nombre").fill("Cata");
  const continuar = page.getByRole("button", { name: "Continuar" });
  await continuar.evaluate((btn) => {
    (btn as HTMLButtonElement).click();
    (btn as HTMLButtonElement).click();
  });
  releaseCreate.resolve();
  await expect(page.getByRole("heading", { name: "Sube la foto de la boleta" })).toBeVisible();
  expect(createBillCalls).toBe(1);
  await page.unroute("**/api/data/rpc/create_bill");

  // 2) Bedrock falla (502): muestra alerta accesible y permite reintentar eligiendo la MISMA foto.
  await page.route("**/api/receipts/*/*/*/parse", (route) =>
    route.fulfill({ status: 502, json: { error: "No pudimos completar la solicitud. Intenta de nuevo." } }), { times: 1 });
  const fileInput = page.locator('input[type="file"]').first();
  await fileInput.setInputFiles(SAMPLE_PNG);
  await expect(page.getByRole("alert")).toContainText("No pudimos leer la boleta");
  await expect(page.getByRole("link", { name: "Anotar a mano" })).toBeVisible();

  // Reintentar con el exactamente mismo archivo funciona (porque se limpió input.value).
  await fileInput.setInputFiles(SAMPLE_PNG);
  await expect(page.getByRole("heading", { name: "¿Cómo la dividen?" })).toBeVisible();

  // Guardar la boleta y obtener el billId.
  await page.getByRole("button", { name: /^Por ítem/ }).click();
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  const billUrl = page.url();
  const billId = billUrl.split("#/b/")[1];

  // 3) Sesión vencida (401) al tomar un ítem traduce a mensaje claro.
  await page.getByRole("link", { name: /Ver boleta/ }).click();
  let expiredOnce = true;
  await page.route("**/api/data/claims**", async (route) => {
    if (expiredOnce && route.request().method() === "POST") {
      expiredOnce = false;
      return route.fulfill({ status: 401, json: { error: "Tu sesión venció." } });
    }
    return route.continue();
  });
  await page.getByRole("button", { name: "Es mío" }).first().click();
  await expect(page.getByRole("alert")).toHaveText("Tu sesión venció. Recarga la página e intenta de nuevo.");
  await page.unroute("**/api/data/claims**");

  // 4) Error en carga inicial de Revisión, Ranking y Reflejos muestra Reintentar y "Ir a mis salidas" apunta a #/salidas.
  await page.goto("about:blank");
  await page.route("**/api/data/**", (route) => route.fulfill({ status: 500, json: { message: "offline" } }));
  await page.goto(`/#/b/${billId}/revision`);
  await expect(page.getByRole("alert")).toHaveText("No pudimos cargar la boleta. Intenta de nuevo.");
  await expect(page.getByRole("link", { name: "Ir a mis salidas" })).toHaveAttribute("href", "#/salidas");
  await page.unroute("**/api/data/**");
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByRole("heading", { name: "Revisa la boleta" })).toBeVisible();

  // Fallo inicial de game_rounds en Ranking y Reflejos muestra error con Reintentar.
  for (const sub of ["ranking", "reflejos"] as const) {
    await page.goto("about:blank");
    let failRounds = true;
    await page.route("**/api/data/game_rounds**", (route) =>
      failRounds ? route.fulfill({ status: 500, json: { message: "offline" } }) : route.continue());
    await page.goto(`/#/b/${billId}/${sub}`);
    await expect(page.getByRole("alert")).toHaveText("No pudimos cargar los juegos de la salida. Intenta de nuevo.");
    failRounds = false;
    await page.getByRole("button", { name: "Reintentar" }).click();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await page.unroute("**/api/data/game_rounds**");
  }

  // 5) Grupo: error de carga no anida <main>, y formularios de grupos usan campos >= 16px sin doble borde ni doble envío.
  await page.goto("/#/salidas");
  await page.getByRole("button", { name: "Nuevo grupo" }).click();
  const groupDialog = page.getByRole("dialog", { name: "Nuevo grupo" });
  const groupInput = groupDialog.getByLabel("Nombre del grupo");
  const styles = await groupInput.evaluate((input) => {
    const label = input.closest("label");
    return {
      inputFontSize: parseFloat(getComputedStyle(input).fontSize),
      labelBorderWidth: label ? parseFloat(getComputedStyle(label).borderTopWidth) : 0,
    };
  });
  expect(styles.inputFontSize).toBeGreaterThanOrEqual(16);
  expect(styles.labelBorderWidth).toBe(0);

  let createGroupCalls = 0;
  const releaseGroup = Promise.withResolvers<void>();
  await page.route("**/api/data/rpc/create_group", async (route) => {
    createGroupCalls += 1;
    await releaseGroup.promise;
    await route.continue();
  });
  await groupInput.fill("Pichanga");
  await groupDialog.getByLabel("Tu nombre en el grupo").fill("Cata");
  await groupDialog.getByRole("button", { name: "Crear grupo" }).evaluate((btn) => {
    (btn as HTMLButtonElement).click();
    (btn as HTMLButtonElement).click();
  });
  releaseGroup.resolve();
  await expect(page.getByRole("heading", { name: "Pichanga" })).toBeVisible();
  expect(createGroupCalls).toBe(1);
  await page.unroute("**/api/data/rpc/create_group");

  const groupUrl = page.url();
  await page.goto("about:blank");
  let failGroup = true;
  await page.route("**/api/data/rpc/get_group_ledger", (route) =>
    failGroup ? route.fulfill({ status: 500, json: { message: "offline" } }) : route.continue());
  await page.goto(groupUrl);
  await expect(page.locator("main")).toHaveCount(1);
  await expect(page.getByRole("alert")).toHaveText("No pudimos cargar el grupo. Intenta de nuevo.");
  failGroup = false;
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByRole("heading", { name: "Pichanga" })).toBeVisible();
  await page.unroute("**/api/data/rpc/get_group_ledger");
});

test("recorrido de punta a punta con código manual, descuento, propina, práctica, Difícil, monto fijo, cierre y WhatsApp en móvil y escritorio", async ({ page, context, browser, baseURL }) => {
  test.setTimeout(90_000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 1280, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Nueva salida" }).first().click();
  await page.getByLabel("Tu nombre").fill("Augusto");
  await page.getByRole("button", { name: "Continuar" }).click();

  // Crear boleta a mano con ítem multi-unidad y descuento.
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await page.getByLabel("Nombre de la salida").fill("Bar del barrio");
  await page.getByLabel("Cant.").fill("2");
  await page.getByLabel("Detalle").fill("Shop");
  await page.getByLabel("Monto", { exact: true }).fill("10000");
  await page.getByRole("button", { name: "Listo", exact: true }).click();
  await page.getByRole("button", { name: "Descuento", exact: true }).click();
  await page.getByLabel("Monto", { exact: true }).fill("2000");
  await page.getByRole("button", { name: "Listo", exact: true }).click();
  await page.getByLabel("Total impreso en la boleta").fill("8000");
  await page.getByRole("group", { name: "Propina de la boleta" }).getByRole("button", { name: "10%" }).click();
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  const code = (await page.locator(".qr-code").textContent())?.trim() ?? "";

  // Invitado se une desde #/unirse con código manual en teléfono (390×844).
  const guestCtx = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, permissions: ["clipboard-read", "clipboard-write"] });
  try {
    const guest = await guestCtx.newPage();
    await guest.goto("/#/unirse");
    await guest.getByLabel("Código").fill(code);
    await guest.getByLabel("Tu nombre").fill("Valeria");
    await guest.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(guest.getByRole("heading", { name: "Boletas (1)" })).toBeVisible();
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    // Cada uno toma 1 unidad de Shop ×2.
    await guest.getByRole("link", { name: /Ver boleta Bar del barrio/ }).click();
    await guest.getByRole("button", { name: "Tomar 1 de Shop" }).click();

    await page.getByRole("button", { name: "Ir a la salida" }).click();
    await page.getByRole("link", { name: /Ver boleta Bar del barrio/ }).click();
    await page.getByRole("button", { name: "Tomar 1 de Shop" }).click();

    // Ir a Juegos: cambiar a Difícil, hacer práctica previa, poner recargo monto fijo $1.000 y jugar una ronda.
    await openTab(page, "Juegos");
    await openTab(guest, "Juegos");
    await guest.getByRole("button", { name: "Estoy listo" }).click();
    await expect(page.getByText("Todos listos")).toBeVisible({ timeout: 10_000 });

    await page.getByRole("button", { name: /^Nivel/ }).click();
    const diffDialog = page.getByRole("dialog", { name: "Elige la dificultad" });
    await diffDialog.getByRole("radio", { name: /^Normal/ }).focus();
    await page.keyboard.press("ArrowRight");
    await diffDialog.getByRole("button", { name: "Listo", exact: true }).click();
    await expect(page.getByRole("button", { name: "Nivel Difícil" })).toBeVisible();

    await page.getByRole("button", { name: "Practicar Reflejos (Difícil)" }).click();
    await expect(page.getByText("Práctica · No cuenta")).toBeVisible();
    await page.getByRole("button", { name: "Salir" }).click();
    await expect(page.getByRole("button", { name: "Práctica usada para este juego" })).toBeDisabled();

    await page.getByRole("button", { name: "Recargo Sin recargo" }).click();
    const recargo = page.getByRole("dialog", { name: "Recargo al último" });
    await recargo.getByRole("radio", { name: /^Monto fijo/ }).check({ force: true });
    await recargo.getByRole("button", { name: "$1.000" }).click();
    await recargo.getByRole("button", { name: "Listo", exact: true }).click();
    await expect(page.getByRole("button", { name: "Recargo $1.000 al último" })).toBeVisible();

    // Guardar datos bancarios del anfitrión, cerrar la salida, compartir resumen y marcar Ya pagué.
    await openTab(page, "Resumen");
    await page.getByRole("button", { name: "Agregar datos" }).click();
    const payout = page.getByRole("dialog", { name: "Tus datos de transferencia" });
    await payout.getByLabel("Pega aquí el texto completo que te da tu banco").fill("Augusto Pinto\nBanco de Chile\nCuenta Corriente\n12345678");
    await payout.getByRole("button", { name: "Guardar datos" }).click();

    await page.getByRole("button", { name: "Cerrar salida" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sí, cerrar" }).click();
    await expect(page.getByRole("heading", { name: "Salida cerrada" })).toBeVisible();

    // Compartir resumen WhatsApp y copiar texto con feedback visible.
    await page.getByRole("button", { name: "Compartir resumen" }).click();
    const shareDialog = page.getByRole("dialog", { name: "Resumen para enviar" });
    await shareDialog.getByLabel("Incluir datos para transferir").check();
    await expect(shareDialog.getByLabel("Texto del resumen")).toContainText("Banco de Chile");
    await shareDialog.getByRole("button", { name: "Copiar texto" }).click();
    await expect(shareDialog.getByRole("button", { name: "Resumen copiado" })).toBeVisible();
    await shareDialog.getByRole("button", { name: "Cerrar" }).click();

    // Invitada marca Ya pagué en móvil y anfitrión lo ve en computador.
    await openTab(guest, "Resumen");
    await expect(guest.getByRole("heading", { name: "Salida cerrada" })).toBeVisible();
    await guest.getByRole("button", { name: "Ya pagué" }).click();
    await expect(page.getByRole("group", { name: "Transferencias" }).getByText("Ya te pagaron")).toBeVisible({ timeout: 10_000 });
  } finally {
    await guestCtx.close();
  }
});
