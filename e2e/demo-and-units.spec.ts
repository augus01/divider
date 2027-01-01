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

test("demo con amigos simulados en vivo, pasos 1–2 de 2, soltar unidades limpio, cierre con Ya pagué y etiqueta Demo", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".logo-loader")).toHaveCount(0);

  await page.getByRole("button", { name: "Demo", exact: true }).click();
  await expect(page).toHaveURL(/\/demo#\/salidas$/);
  await page.getByLabel("Tu nombre").fill("Augusto");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("heading", { name: "Mis salidas" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Demo", exact: true })).toHaveCount(0);

  // El perfil de prueba trae un grupo y salidas demo activas y cerradas.
  await expect(page.getByRole("region", { name: "Grupos" })).toContainText("Crew");
  await expect(page.getByRole("region", { name: "En curso" })).toContainText("Café La Esquina");
  await expect(page.getByRole("region", { name: "En curso" })).toContainText("Pizzería El Horno");
  await expect(page.getByRole("region", { name: "Anteriores" })).toContainText("Fuente La Chilena");
  await expect(page.getByRole("region", { name: "Anteriores" })).toContainText("Picada Don Lucho");
  await page.getByRole("link", { name: /Café La Esquina/ }).click();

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

  // Al completar todas las unidades de Cappuccino ×2, aparece «Soltar» sin «+» deshabilitado ni «Editar división» en la fila superior.
  await cappuccino.getByRole("button", { name: "Tomar 1 de Cappuccino" }).click();
  await expect(cappuccino.getByRole("button", { name: "Soltar mi unidad de Cappuccino" })).toHaveText("Soltar");
  await expect(cappuccino.getByRole("button", { name: "Tomar otra unidad de Cappuccino" })).toHaveCount(0);
  await expect(cappuccino.locator(".split-row-top").getByRole("button", { name: /Editar división/ })).toHaveCount(0);
  await expect(cappuccino.getByText("Falta 1 unidad")).toHaveCount(0);

  // El anfitrión sigue pudiendo abrir «Editar división» dentro de «Entre 2 personas».
  await cappuccino.getByRole("button", { name: "Entre 2 personas" }).click();
  await expect(cappuccino.getByRole("button", { name: "Editar división de Cappuccino" })).toBeVisible();

  // Soltar y volver a tomar funciona en un toque.
  await cappuccino.getByRole("button", { name: "Soltar mi unidad de Cappuccino" }).click();
  await expect(cappuccino.getByText("Falta 1 unidad")).toBeVisible();
  await cappuccino.getByRole("button", { name: "Tomar 1 de Cappuccino" }).click();
  await expect(cappuccino.getByRole("button", { name: "Soltar mi unidad de Cappuccino" })).toBeVisible();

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

  // En Mis salidas la salida queda marcada como «Demo»; la app normal no muestra nada de la demo.
  await page.getByRole("link", { name: "Mis salidas" }).click();
  await expect(page.getByRole("heading", { name: "Mis salidas" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Anteriores" })).toContainText("Demo");
  await page.goto("/");
  await page.getByRole("link", { name: "Mis salidas", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Mis salidas" })).toBeVisible();
  await expect(page.getByText("Café La Esquina")).toHaveCount(0);
  await expect(page.getByText("Todavía no tienes salidas.")).toBeVisible();
});

test("juegos en la demo: Cata, Benja y Sofi dan Listo solos y juegan Reflejos, Ruleta y Cara o sello aplicando recargo", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Demo", exact: true }).click();
  await expect(page).toHaveURL(/\/demo#\/salidas$/);
  await page.getByLabel("Tu nombre").fill("Augusto");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("link", { name: /Café La Esquina/ }).click();
  await page.getByRole("button", { name: /^Partes iguales/ }).click();
  await page.getByRole("button", { name: "Ir a la salida" }).click();

  // Entrar a Juegos: Cata, Benja y Sofi entran al lobby y quedan «Listo» de inmediato (< 2.5 s).
  const lobbyOpenedAt = performance.now();
  await openTab(page, "Juegos");
  await expect(page.getByRole("heading", { name: "Lobby de la salida" })).toBeVisible();
  await expect(page.getByText("Todos listos")).toBeVisible({ timeout: 2500 });
  expect(performance.now() - lobbyOpenedAt).toBeLessThan(2500);
  await expect(page.getByText("4 de 4 listos")).toHaveCount(0);
  for (const friend of ["Cata", "Benja", "Sofi"]) {
    await expect(page.getByText(friend, { exact: true })).toBeVisible();
  }

  // Configurar recargo 10% al último e iniciar Reflejos.
  await page.getByRole("button", { name: "Recargo Sin recargo" }).click();
  const recargo = page.getByRole("dialog", { name: "Recargo al último" });
  await recargo.getByRole("radio", { name: /^Porcentaje/ }).check({ force: true });
  await recargo.getByRole("button", { name: "Listo", exact: true }).click();
  await expect(page.getByRole("button", { name: "Recargo 10% al último" })).toBeVisible();

  await page.getByRole("button", { name: "Iniciar Reflejos" }).click();
  await expect(page.getByRole("button", { name: "Tocar la pantalla" })).toBeVisible({ timeout: 8000 });
  await page.getByRole("button", { name: "Tocar la pantalla" }).click();
  await expect(page.getByRole("heading", { name: "Toca." })).toBeVisible({ timeout: 6000 });
  await page.waitForTimeout(180);
  await page.getByRole("button", { name: "Tocar la pantalla" }).click();
  await expect(page.getByRole("button", { name: "Ver ranking" })).toBeVisible({ timeout: 5000 });
  await page.getByRole("button", { name: "Ver ranking" }).click();

  // Los 3 amigos simulados terminan la ronda y aparece el recargo en el ranking.
  await expect(page.getByRole("heading", { name: "Ranking" })).toBeVisible();
  await expect(page.getByText("Jugando", { exact: true })).toHaveCount(0, { timeout: 10000 });
  await expect(page.getByText("Último", { exact: true })).toBeVisible();

  // Jugar Ruleta con los 4 integrantes.
  await page.getByRole("button", { name: "Otra ronda" }).click();
  await expect(page.getByText("Todos listos")).toBeVisible({ timeout: 2500 });
  await page.getByRole("button", { name: "Cambiar", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Elige el juego" });
  await sheet.getByRole("tab", { name: "Para los más valientes" }).click();
  await sheet.getByRole("button", { name: "Listo", exact: true }).click();
  await page.getByRole("button", { name: "Iniciar Ruleta" }).click();
  await expect(page.getByText("Azar · Uno no paga")).toBeVisible({ timeout: 8000 });
  await expect(page.getByRole("button", { name: "Ver resultado" })).toBeVisible({ timeout: 10000 });
  await page.getByRole("button", { name: "Ver resultado" }).click();
  await expect(page.getByText(/no paga/i).first()).toBeVisible();

  // Jugar Cara o sello eligiendo a Cata (simulada) como retadora: lanza sola en vivo.
  await page.getByRole("button", { name: "Otra ronda" }).click();
  await expect(page.getByText("Todos listos")).toBeVisible({ timeout: 2500 });
  await page.getByRole("button", { name: "Cambiar", exact: true }).click();
  const sheet2 = page.getByRole("dialog", { name: "Elige el juego" });
  await sheet2.getByRole("tab", { name: "Para los más valientes" }).click();
  await sheet2.getByRole("radio", { name: /^Ruleta\./ }).focus();
  await page.keyboard.press("ArrowRight");
  await sheet2.getByRole("button", { name: "Listo", exact: true }).click();
  await page.getByRole("button", { name: /^Quién se la juega/ }).click();
  const targetDialog = page.getByRole("dialog", { name: "Quién se la juega" });
  await targetDialog.getByRole("radio", { name: "Cata" }).check({ force: true });
  await targetDialog.getByRole("button", { name: "Listo", exact: true }).click();
  await page.getByRole("button", { name: "Iniciar Cara o sello" }).click();
  await expect(page.getByText("Cara o sello · Se la juega Cata")).toBeVisible({ timeout: 8000 });
  await expect(page.getByRole("button", { name: "Ver resultado" })).toBeVisible({ timeout: 10000 });
  await page.getByRole("button", { name: "Ver resultado" }).click();
  await expect(page.getByText(/Cata (no paga|paga doble)/)).toBeVisible();
  await page.getByRole("button", { name: "Ver el resumen final" }).click();
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Total de la salida" })).toContainText("$10.000");
});

test("ítems con cantidad permiten soltar limpio sin + deshabilitado y los simulados nunca entran a salidas reales", async ({ page, browser, baseURL, request }) => {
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

  // Intentos de sumar amigos simulados o entrar al lobby demo en una salida real son rechazados.
  const deniedDemo = await request.post(new URL("/api/data/rpc/demo_join_member", createRes.url()).href, {
    headers: { cookie, origin },
    data: { p_bill_id: realBillId, p_member_key: "cata" },
  });
  expect(deniedDemo.status()).toBe(400);
  expect(await deniedDemo.json()).toMatchObject({ message: "not demo bill" });

  const deniedDemoLobby = await request.post(new URL("/api/data/rpc/demo_lobby_ready", createRes.url()).href, {
    headers: { cookie, origin },
    data: { p_bill_id: realBillId, p_member_key: "cata", p_ready_for: "start", p_draft: {} },
  });
  expect(deniedDemoLobby.status()).toBe(400);
  expect(await deniedDemoLobby.json()).toMatchObject({ message: "not demo bill" });

  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await expect(page.locator(".table-top")).not.toContainText("Demo");
  await page.getByRole("link", { name: /Ver boleta Cafecito real/ }).click();

  const cappuccino = itemRow(page, "Cappuccino ×2");
  await cappuccino.getByRole("button", { name: "Tomar 1 de Cappuccino" }).click();
  await expect(cappuccino.getByText("Falta 1 unidad")).toBeVisible();
  await expect(page.getByRole("region", { name: "Tu parte" })).toContainText("$2.500");

  // Con 1 de 2 unidades tomadas, aumentar a 2 funciona y al quedar completo muestra «Soltar 1» sin «+».
  await cappuccino.getByRole("button", { name: "Tomar otra unidad de Cappuccino" }).click();
  await expect(cappuccino.getByText("Falta 1 unidad")).toHaveCount(0);
  await expect(cappuccino.getByRole("button", { name: "Soltar 1 unidad de Cappuccino" })).toHaveText("Soltar 1");
  await expect(cappuccino.getByRole("button", { name: "Tomar otra unidad de Cappuccino" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Tu parte" })).toContainText("$5.000");
  await cappuccino.getByRole("button", { name: "Soltar 1 unidad de Cappuccino" }).click();
  await expect(cappuccino.getByText("Falta 1 unidad")).toBeVisible();
  await expect(page.getByRole("region", { name: "Tu parte" })).toContainText("$2.500");

  // Un segundo integrante toma la unidad restante y ve «Soltar» limpio sin «+» deshabilitado.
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
    await expect(guestCap.getByRole("button", { name: "Soltar mi unidad de Cappuccino" })).toHaveText("Soltar");
    await expect(guestCap.getByRole("button", { name: "Tomar otra unidad de Cappuccino" })).toHaveCount(0);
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
