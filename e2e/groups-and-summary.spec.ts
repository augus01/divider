import { expect, test, type Page } from "@playwright/test";

function tableNav(page: Page) {
  return page.getByRole("navigation", { name: "Navegación de la salida" });
}

async function openTab(page: Page, name: "Boletas" | "Resumen" | "Juegos" | "QR") {
  const bubble = tableNav(page).getByRole("link", { name });
  await bubble.click();
  await expect(bubble).toHaveAttribute("aria-current", "page");
}

async function createEqualGroupOuting(page: Page, name: string, total: string) {
  await page.getByRole("button", { name: "Nueva salida" }).click();
  await expect(page.getByRole("heading", { name: "Sube la foto de la boleta" })).toBeVisible();
  await page.getByRole("link", { name: "Partes iguales, solo con el total" }).click();
  await page.getByLabel("Nombre de la salida").fill(name);
  await page.getByLabel("Total de la boleta").fill(total);
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
}

test("grupos recurrentes: crear salida, unirse desde el grupo con confirmación, saldo acumulado y RLS", async ({ page, browser, baseURL }) => {
  await page.goto("/#/salidas");
  await page.getByRole("button", { name: "Nuevo grupo" }).click();
  const dialog = page.getByRole("dialog", { name: "Nuevo grupo" });
  await dialog.getByLabel("Nombre del grupo").fill("Los del lab");
  await dialog.getByLabel("Tu nombre en el grupo").fill("Augusto");
  await dialog.getByRole("button", { name: "Crear grupo" }).click();

  await expect(page.getByRole("heading", { name: "Los del lab" })).toBeVisible();
  const groupUrl = page.url();
  const groupId = groupUrl.split("#/grupos/")[1];
  const groupCode = (await page.locator(".code").textContent())?.trim() ?? "";
  expect(groupCode).toHaveLength(6);

  // Cata se suma al grupo una sola vez mediante enlace #/g/:code.
  const cataContext = await browser.newContext();
  const outsiderContext = await browser.newContext();
  try {
    const cata = await cataContext.newPage();
    await cata.goto(`${baseURL}/#/g/${groupCode}`);
    await cata.getByLabel("Tu nombre").fill("Cata");
    await cata.getByRole("button", { name: "Entrar al grupo" }).click();
    await expect(cata.getByRole("heading", { name: "Los del lab" })).toBeVisible();
    await expect(cata.getByText("Integrantes (2)")).toBeVisible();

    // Un tercero fuera del grupo no puede leer el saldo ni crear salidas del grupo (RLS).
    const outsider = await outsiderContext.newPage();
    await outsider.goto(`${baseURL}/#/salidas`);
    const guestRes = await outsider.request.post(`${baseURL}/api/session/guest`, { headers: { origin: baseURL! } });
    expect(guestRes.ok()).toBe(true);
    const deniedLedger = await outsider.request.post(`${baseURL}/api/data/rpc/get_group_ledger`, {
      headers: { origin: baseURL!, "content-type": "application/json" },
      data: { p_group_id: groupId },
    });
    expect(deniedLedger.status()).toBe(400);
    expect(await deniedLedger.json()).toMatchObject({ message: "not group member" });

    // Augusto crea la primera salida desde el grupo en 1 toque ($10.000 -> Cata debe $5.000).
    await page.reload();
    await expect(page.getByText("Integrantes (2)")).toBeVisible();
    await createEqualGroupOuting(page, "Almuerzo del lab", "10000");

    // Cata no entra sola a la salida: se une al presionarla dentro del grupo y confirmar.
    await cata.goto(`${baseURL}/#/salidas`);
    await expect(cata.getByText("Almuerzo del lab")).toHaveCount(0);
    await cata.goto(groupUrl);
    await cata.getByRole("button", { name: /Almuerzo del lab/ }).click();
    const joinDialog = cata.getByRole("dialog", { name: "¿Unirte a esta salida?" });
    await expect(joinDialog).toContainText("Almuerzo del lab");
    await joinDialog.getByRole("button", { name: "Unirme" }).click();
    await expect(cata.getByRole("heading", { name: "Partes iguales" })).toBeVisible();
    await cata.goto(`${baseURL}/#/salidas`);
    await expect(cata.getByText("Almuerzo del lab")).toBeVisible();

    // Augusto ve a Cata sumada y cierra la primera salida.
    await page.reload();
    await expect(page.getByRole("region", { name: "Tu parte" })).toContainText("$5.000");
    await openTab(page, "Resumen");
    await page.getByRole("button", { name: "Cerrar salida" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sí, cerrar" }).click();
    await expect(page.getByRole("heading", { name: "Salida cerrada" })).toBeVisible();

    // Segunda salida del grupo ($7.000 -> Cata debe $3.500 más = $8.500 en total).
    await page.goto(groupUrl);
    await expect(page.getByRole("region", { name: "Saldo acumulado" })).toContainText("Cata te debe $5.000 en total");
    await createEqualGroupOuting(page, "Café del lab", "7000");

    // Cata también se une a la segunda salida antes de que Augusto la cierre.
    await cata.goto(groupUrl);
    await cata.getByRole("button", { name: /Café del lab/ }).click();
    const joinSecond = cata.getByRole("dialog", { name: "¿Unirte a esta salida?" });
    await joinSecond.getByRole("button", { name: "Unirme" }).click();
    await expect(cata.getByRole("heading", { name: "Partes iguales" })).toBeVisible();

    await page.reload();
    await expect(page.getByRole("region", { name: "Tu parte" })).toContainText("$3.500");
    await openTab(page, "Resumen");
    await page.getByRole("button", { name: "Cerrar salida" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sí, cerrar" }).click();
    await expect(page.getByRole("heading", { name: "Salida cerrada" })).toBeVisible();

    // Saldo acumulado en el grupo: $8.500 en total.
    await page.goto(groupUrl);
    await expect(page.getByRole("region", { name: "Saldo acumulado" })).toContainText("Cata te debe $8.500 en total");

    // Cata ve su deuda acumulada y al marcar «Ya pagué» en Café del lab, baja a $5.000.
    await cata.goto(groupUrl);
    await expect(cata.getByRole("region", { name: "Saldo acumulado" })).toContainText("Le debes $8.500 a Augusto en total");
    await cata.getByRole("link", { name: /Café del lab/ }).click();
    await cata.getByRole("button", { name: "Ya pagué" }).click();
    await expect(cata.getByText("Pagado", { exact: true })).toBeVisible();

    await cata.goto(groupUrl);
    await expect(cata.getByRole("region", { name: "Saldo acumulado" })).toContainText("Le debes $5.000 a Augusto en total");
  } finally {
    await cataContext.close();
    await outsiderContext.close();
  }
});

test("compartir resumen al cerrar la salida: montos exactos, datos bancarios opcionales y bloqueo si está abierta", async ({ page, browser, baseURL }) => {
  await page.goto("/");
  const created = page.waitForResponse("**/api/data/rpc/create_bill");
  await page.getByRole("button", { name: "Nueva salida" }).first().click();
  await page.getByLabel("Tu nombre").fill("Ana");
  await page.getByRole("button", { name: "Continuar" }).click();
  const createRes = await created;
  const { id: billId } = await createRes.json();

  await page.getByRole("link", { name: "Partes iguales, solo con el total" }).click();
  await page.getByLabel("Nombre de la salida").fill("Picoteo");
  await page.getByLabel("Total de la boleta").fill("10000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  const code = (await page.locator(".qr-code").textContent())?.trim() ?? "";

  const guestContext = await browser.newContext();
  try {
    const guest = await guestContext.newPage();
    await guest.goto(`${baseURL}/#/m/${code}`);
    await guest.getByLabel("Tu nombre").fill("Diego");
    await guest.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(guest.getByRole("heading", { name: "Partes iguales" })).toBeVisible();

    await page.getByRole("button", { name: "Ir a la salida" }).click();
    await openTab(page, "Resumen");

    // Mientras está abierta, no se muestra «Compartir resumen» y el endpoint responde 409.
    await expect(page.getByRole("button", { name: "Compartir resumen" })).toHaveCount(0);
    const openSummary = await page.request.post(`${baseURL}/api/bills/${billId}/summary`, {
      headers: { origin: baseURL!, "content-type": "application/json" },
      data: {},
    });
    expect(openSummary.status()).toBe(409);

    // Guardar datos bancarios del pagador antes de cerrar.
    await page.getByRole("button", { name: "Agregar datos" }).click();
    const payoutDialog = page.getByRole("dialog");
    await payoutDialog.getByLabel("Pega aquí el texto completo que te da tu banco").fill("Ana Perez\nBanco Estado\nCuenta Vista\n12345678");
    await payoutDialog.getByRole("button", { name: "Guardar datos" }).click();
    await expect(page.getByText("Banco Estado")).toBeVisible();

    // Cerrar la salida y abrir «Compartir resumen».
    await page.getByRole("button", { name: "Cerrar salida" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sí, cerrar" }).click();
    await expect(page.getByRole("heading", { name: "Salida cerrada" })).toBeVisible();

    await page.getByRole("button", { name: "Compartir resumen" }).click();
    const dialog = page.getByRole("dialog", { name: "Resumen para enviar" });
    const preview = dialog.getByLabel("Texto del resumen");
    await expect(preview).toContainText("Picoteo");
    await expect(preview).toContainText("$10.000");
    await expect(preview).toContainText("Ana: $5.000");
    await expect(preview).toContainText("Diego: $5.000");
    await expect(preview).toContainText("Diego a Ana: $5.000");

    // Por defecto NO incluye datos bancarios.
    await expect(preview).not.toContainText("BancoEstado");
    await expect(preview).not.toContainText("12345678");

    // Al marcar la casilla, agrega los datos bancarios y actualiza el enlace de WhatsApp.
    await dialog.getByLabel("Incluir datos para transferir").check();
    await expect(preview).toContainText("Datos para transferir:");
    await expect(preview).toContainText("BancoEstado");
    await expect(preview).toContainText("12345678");
    const waHref = await dialog.getByRole("link", { name: "Abrir en WhatsApp" }).getAttribute("href");
    expect(waHref).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(decodeURIComponent(waHref ?? "")).toContain("12345678");
  } finally {
    await guestContext.close();
  }
});

test("privacidad informa la retención de 90 días para grupos sin actividad", async ({ page }) => {
  await page.goto("/#/privacidad");
  await expect(page.getByText("Los grupos sin actividad se borran a los 90 días.")).toBeVisible();
});

test("grupos: Nuevo grupo va a lo ancho sin grupos, vuelve a la cabecera y las tarjetas usan todo el ancho", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 844 });
  await page.goto("/#/salidas");
  await expect(page.getByRole("heading", { name: "Mis salidas" })).toBeVisible();

  const section = page.getByRole("region", { name: "Grupos" });
  const emptyButton = section.getByRole("button", { name: "Nuevo grupo" });
  await expect(emptyButton).toBeVisible();
  await expect(section.getByText("Crea un grupo con quienes sales seguido")).toBeVisible();
  const sectionBox = (await section.boundingBox())!;
  const emptyBox = (await emptyButton.boundingBox())!;
  expect(Math.abs(emptyBox.width - sectionBox.width)).toBeLessThanOrEqual(2);

  await emptyButton.click();
  const dialog = page.getByRole("dialog", { name: "Nuevo grupo" });
  await dialog.getByLabel("Nombre del grupo").fill("Crew");
  await dialog.getByLabel("Tu nombre en el grupo").fill("Augusto");
  await dialog.getByRole("button", { name: "Crear grupo" }).click();
  await expect(page.getByRole("heading", { name: "Crew" })).toBeVisible();

  await page.goto("/#/salidas");
  await expect(section.locator(".grupo-card")).toHaveCount(1);
  const headerButton = section.locator(".topbar").getByRole("button", { name: "Nuevo grupo" });
  await expect(headerButton).toBeVisible();
  expect((await headerButton.boundingBox())!.width).toBeLessThan(sectionBox.width / 2);
  expect(Math.abs((await section.locator(".grupo-card").boundingBox())!.width - sectionBox.width)).toBeLessThanOrEqual(2);

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect((await section.locator(".grupo-card").boundingBox())!.width).toBeLessThanOrEqual(390);
});

test("quien entra al grupo después puede unirse a una salida activa con confirmación", async ({ page, browser, baseURL }) => {
  await page.goto("/#/salidas");
  await page.getByRole("button", { name: "Nuevo grupo" }).click();
  const dialog = page.getByRole("dialog", { name: "Nuevo grupo" });
  await dialog.getByLabel("Nombre del grupo").fill("Tardíos");
  await dialog.getByLabel("Tu nombre en el grupo").fill("Augusto");
  await dialog.getByRole("button", { name: "Crear grupo" }).click();
  await expect(page.getByRole("heading", { name: "Tardíos" })).toBeVisible();
  const groupCode = (await page.locator(".code").textContent())?.trim() ?? "";

  await createEqualGroupOuting(page, "Cena tardía", "12000");

  const lateContext = await browser.newContext({ baseURL });
  try {
    const late = await lateContext.newPage();
    await late.goto(`/#/g/${groupCode}`);
    await late.getByLabel("Tu nombre").fill("Diego");
    await late.getByRole("button", { name: "Entrar al grupo" }).click();
    await expect(late.getByRole("heading", { name: "Tardíos" })).toBeVisible();
    await expect(late.getByText("Integrantes (2)")).toBeVisible();

    await late.getByRole("button", { name: /Cena tardía/ }).click();
    const dialog = late.getByRole("dialog", { name: "¿Unirte a esta salida?" });
    await expect(dialog).toContainText("Cena tardía");
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialog).toHaveCount(0);

    await late.getByRole("button", { name: /Cena tardía/ }).click();
    await late.getByRole("dialog", { name: "¿Unirte a esta salida?" }).getByRole("button", { name: "Unirme" }).click();
    await expect(late.getByRole("heading", { name: "Partes iguales" })).toBeVisible();
    await expect(late.getByRole("region", { name: "Tu parte" })).toContainText("$6.000");

    await late.goto("/#/salidas");
    await expect(late.getByText("Cena tardía")).toBeVisible();
  } finally {
    await lateContext.close();
  }
});
