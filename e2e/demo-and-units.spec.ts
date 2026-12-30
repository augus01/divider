import { expect, test, type Page } from "@playwright/test";

function tableNav(page: Page) {
  return page.getByRole("navigation", { name: "Navegación de la salida" });
}

async function openTab(page: Page, name: "Boletas" | "Resumen" | "Juegos" | "QR") {
  const bubble = tableNav(page).getByRole("link", { name });
  await bubble.click();
  await expect(bubble).toHaveAttribute("aria-current", "page");
}

function itemRow(page: Page, name: string) {
  return page.locator(".list-row").filter({ has: page.getByText(name, { exact: true }) });
}

test("demo con amigos simulados en vivo, pasos 1–2 de 2, unidades en Cappuccino ×2, cierre con Ya pagué y etiqueta Demo", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".logo-loader")).toHaveCount(0);

  await page.getByRole("button", { name: "Probar sin boleta" }).click();
  await page.getByLabel("Tu nombre").fill("Augusto");
  await page.getByRole("button", { name: "Continuar" }).click();

  // La demo no arranca en «Paso 2 de 3».
  await expect(page.getByRole("heading", { name: "¿Cómo la dividen?" })).toBeVisible();
  await expect(page.getByText("Demo · Paso 1 de 2")).toBeVisible();
  await expect(page.getByText("Paso 2 de 3")).toHaveCount(0);

  await page.getByRole("button", { name: /^Por ítem/ }).click();
  await expect(page.getByText("Demo · Paso 1 de 2")).toBeVisible();
  await expect(page.getByText("Paso 2 de 3")).toHaveCount(0);
  await expect(page.getByText("Cuadra con la boleta")).toBeVisible();
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();

  await expect(page.getByText("Demo · Paso 2 de 2")).toBeVisible();
  await expect(page.getByText("Paso 3 de 3")).toHaveCount(0);

  // Cata, Benja y Sofi entran en vivo.
  for (const friend of ["Cata", "Benja", "Sofi"]) {
    await expect(page.getByText(friend, { exact: true })).toBeVisible({ timeout: 8000 });
  }
  await expect(page.getByText("4 personas")).toBeVisible();

  // Entrar a la salida y observar las pestañas instantáneas + reclamos en vivo.
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await expect(page.locator(".table-top")).toContainText("Demo");

  // Cambio instantáneo entre Boletas, Resumen y Juegos sin «Cargando pantalla…».
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { tabLoaders: string[] }).tabLoaders = seen;
    new MutationObserver(() => {
      const loader = document.querySelector(".logo-loader");
      if (loader) seen.push(loader.textContent ?? "");
    }).observe(document.body, { childList: true, subtree: true });
  });
  await openTab(page, "Resumen");
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
  await openTab(page, "Juegos");
  await expect(page.getByRole("heading", { name: "Lobby de la salida" })).toBeVisible();
  await openTab(page, "Boletas");
  await expect(page.getByRole("heading", { name: "Boletas (1)" })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { tabLoaders: string[] }).tabLoaders)).toEqual([]);

  // Abrir la boleta «Café La Esquina» y esperar que Cata, Benja y Sofi reclamen en vivo.
  await page.getByRole("link", { name: /Ver boleta Café La Esquina/ }).click();
  const cappuccino = itemRow(page, "Cappuccino ×2");
  const medialuna = itemRow(page, "Medialuna ×2");
  await expect(cappuccino.getByText("Falta 1 unidad")).toBeVisible({ timeout: 10000 });
  await expect(medialuna.getByText("Falta 1 unidad")).toBeVisible({ timeout: 10000 });

  // El usuario toma 1 de 2 unidades de Cappuccino ($2.500) y 1 de 2 de Medialuna ($1.000).
  await cappuccino.getByRole("button", { name: "Tomar 1 de Cappuccino" }).click();
  await expect(cappuccino.getByRole("group", { name: "Tus unidades de Cappuccino" })).toContainText("1");
  await expect(cappuccino.getByRole("button", { name: "Tomar otra unidad de Cappuccino" })).toBeDisabled();
  await expect(cappuccino.getByText("Falta 1 unidad")).toHaveCount(0);

  // Con 1 unidad pendiente en Medialuna, el cierre sigue bloqueado.
  await openTab(page, "Resumen");
  await expect(page.getByRole("region", { name: "Cerrar salida" })).toContainText("1 sin asignar");
  await expect(page.getByRole("button", { name: "Cerrar salida" })).toHaveCount(0);

  // Completar la unidad restante de Medialuna.
  await page.getByRole("link", { name: "Ir a Boletas" }).click();
  await page.getByRole("link", { name: /Ver boleta Café La Esquina/ }).click();
  await medialuna.getByRole("button", { name: "Tomar 1 de Medialuna" }).click();
  await expect(medialuna.getByText("Falta 1 unidad")).toHaveCount(0);

  // Verificar cuadratura al peso ($10.000 total: Tú $3.500, Cata $2.500, Benja $3.000, Sofi $1.000) y cerrar.
  await openTab(page, "Resumen");
  await expect(page.getByRole("region", { name: "Total de la salida" })).toContainText("$10.000");
  await expect(page.getByRole("group", { name: "Tu parte" })).toContainText("$3.500");
  await page.getByRole("button", { name: "Cerrar salida" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sí, cerrar" }).click();
  await expect(page.getByRole("heading", { name: "Salida cerrada" })).toBeVisible();

  // Al cerrar, uno de los amigos simulados marca «Ya pagué» en vivo.
  const transfers = page.getByRole("group", { name: "Transferencias" });
  await expect(transfers.getByText("Pagado", { exact: true })).toBeVisible({ timeout: 8000 });
  await expect(transfers.getByText("Pendiente", { exact: true })).toHaveCount(2);

  // En Mis salidas, la salida queda marcada como «Demo» y desde / se llega en 1 toque.
  await page.getByRole("link", { name: "Mis salidas" }).click();
  await expect(page.getByRole("heading", { name: "Mis salidas" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Anteriores" })).toContainText("Demo");
  await page.goto("/");
  await page.getByRole("link", { name: "Mis salidas", exact: true }).click();
  await expect(page.getByRole("region", { name: "Anteriores" })).toContainText("Café La Esquina");
});

test("ítems con cantidad permiten 1 de 2 unidades, impiden superar disponibles y los simulados nunca entran a salidas reales", async ({ page, browser, baseURL, request }) => {
  await page.goto("/");
  const created = page.waitForResponse("**/api/data/rpc/create_bill");
  await page.getByRole("button", { name: "Nueva salida" }).first().click();
  await page.getByLabel("Tu nombre").fill("Ana");
  await page.getByRole("button", { name: "Continuar" }).click();
  const createRes = await created;
  const { id: realBillId } = await createRes.json();
  const { cookie, origin } = await createRes.request().allHeaders();

  // Crear ítem con cantidad 2 a mano.
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await page.getByLabel("Nombre de la salida").fill("Cafecito real");
  await page.getByLabel("Cant.").fill("2");
  await page.getByLabel("Detalle").fill("Cappuccino");
  await page.getByLabel("Monto", { exact: true }).fill("5000");
  await page.getByRole("button", { name: "Listo", exact: true }).click();
  await page.getByLabel("Total impreso en la boleta").fill("5000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  const code = await page.locator(".qr-code").textContent();

  // Un intento de sumar amigos simulados a una salida real es rechazado por la base.
  const deniedDemo = await request.post(new URL("/api/data/rpc/demo_join_member", createRes.url()).href, {
    headers: { cookie, origin },
    data: { p_bill_id: realBillId, p_member_key: "cata" },
  });
  expect(deniedDemo.status()).toBe(400);
  expect(await deniedDemo.json()).toMatchObject({ message: "not demo bill" });

  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await expect(page.locator(".table-top")).not.toContainText("Demo");
  await page.getByRole("link", { name: /Ver boleta Cafecito real/ }).click();

  const cappuccino = itemRow(page, "Cappuccino ×2");
  await cappuccino.getByRole("button", { name: "Tomar 1 de Cappuccino" }).click();
  await expect(cappuccino.getByText("Falta 1 unidad")).toBeVisible();
  await expect(page.getByRole("region", { name: "Tu parte" })).toContainText("$2.500");

  // Con 1 de 2 unidades tomadas, aumentar a 2 funciona y reducir de vuelta a 1 también.
  await cappuccino.getByRole("button", { name: "Tomar otra unidad de Cappuccino" }).click();
  await expect(cappuccino.getByText("Falta 1 unidad")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Tu parte" })).toContainText("$5.000");
  await cappuccino.getByRole("button", { name: "Quitar 1 unidad de Cappuccino" }).click();
  await expect(cappuccino.getByText("Falta 1 unidad")).toBeVisible();
  await expect(page.getByRole("region", { name: "Tu parte" })).toContainText("$2.500");

  // Un segundo integrante toma la unidad restante.
  const guestContext = await browser.newContext();
  try {
    const guest = await guestContext.newPage();
    await guest.goto(`${baseURL}/#/m/${code}`);
    await guest.getByLabel("Tu nombre").fill("Pablo");
    await guest.getByRole("button", { name: "Entrar", exact: true }).click();
    await guest.getByRole("link", { name: /Ver boleta Cafecito real/ }).click();
    const guestCap = itemRow(guest, "Cappuccino ×2");
    await guestCap.getByRole("button", { name: "Tomar 1 de Cappuccino" }).click();
    await expect(guestCap.getByText("Falta 1 unidad")).toHaveCount(0);
    await expect(guestCap.getByRole("button", { name: "Tomar otra unidad de Cappuccino" })).toBeDisabled();
    await expect(guest.getByRole("region", { name: "Tu parte" })).toContainText("$2.500");

    // Ahora ambos cubrieron las 2 unidades y el anfitrión puede cerrar.
    await openTab(page, "Resumen");
    await page.getByRole("button", { name: "Cerrar salida" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sí, cerrar" }).click();
    await expect(page.getByRole("heading", { name: "Salida cerrada" })).toBeVisible();
  } finally {
    await guestContext.close();
  }
});
