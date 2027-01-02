import { expect, test, type Page } from "@playwright/test";

const picture = {
  name: "boleta.png",
  mimeType: "image/png",
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAP0lEQVR4AexROQoAMAhL/P+f286B1iEWHAxkEMEcxjIRMNHwAEmQd2ri+gjnKXjxvwNVyOb6DjJF3Y8DwO5gAwAA//8sXAUwAAAABklEQVQDADuLV+Fe3/nSAAAAAElFTkSuQmCC", "base64"),
};

async function createBill(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Nueva salida" }).first().click();
  await page.getByLabel("Tu nombre").fill("Cata");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("heading", { name: "Sube la foto de la boleta" })).toBeVisible();
}

async function fillItem(page: Page, name: string, amount: string) {
  await page.getByLabel("Detalle").fill(name);
  await page.getByLabel("Monto", { exact: true }).fill(amount);
  await page.getByRole("button", { name: "Listo", exact: true }).click();
}

/** Cambia de sección con las burbujas de la salida. */
async function openTab(page: Page, name: "Boletas" | "Resumen" | "Juegos" | "QR") {
  const bubble = tableNav(page).getByRole("link", { name });
  await bubble.click();
  await expect(bubble).toHaveAttribute("aria-current", "page");
}

function tableNav(page: Page) {
  return page.getByRole("navigation", { name: "Navegación de la salida" });
}

/** Los ítems están dentro de su boleta, aunque sea la única. */
async function openReceipt(page: Page, name = "") {
  await page.getByRole("link", { name: `Ver boleta ${name}` }).click();
  await expect(page.getByRole("link", { name: "Volver a todas las boletas" })).toBeVisible();
}

async function closeTable(page: Page) {
  await openTab(page, "Resumen");
  await page.getByRole("button", { name: "Cerrar salida" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Sí, / }).click();
}

function item(page: Page, name: string) {
  return page.locator(".list-row").filter({ has: page.getByText(name, { exact: true }) });
}

test("Review blocks negative totals but allows a fully discounted receipt", async ({ page }) => {
  await createBill(page);
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await fillItem(page, "Pizza", "1000");
  await page.getByRole("button", { name: "Descuento", exact: true }).click();
  await page.getByLabel("Monto", { exact: true }).fill("1500");
  await page.getByRole("button", { name: "Listo", exact: true }).click();

  const total = page.getByLabel("Total impreso en la boleta");
  const save = page.getByRole("button", { name: "Todo bien, crear la salida" });
  await total.fill("-500");
  await expect(save).toBeDisabled();
  await expect(page.getByRole("status")).toHaveText("El descuento no puede superar la suma de los ítems.");

  await expect(page.getByRole("button", { name: "Editar Descuento" })).toBeVisible();
  await page.getByRole("button", { name: "Editar Descuento" }).click();
  await page.getByLabel("Monto", { exact: true }).fill("1000");
  await page.getByRole("button", { name: "Listo", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("El total impreso no puede ser negativo.");
  await expect(save).toBeDisabled();

  await total.fill("0");
  await expect(page.getByRole("status")).toHaveText("Cuadra con la boleta");
  await expect(save).toBeEnabled();
  await save.click();
  await expect(page.getByRole("img", { name: /Código QR para entrar/ })).toBeVisible();
});

test("amounts stop at 100.000.000 and a database error never reaches the screen", async ({ page }) => {
  const limit = "El monto no puede superar $100.000.000.";
  await createBill(page);
  await page.getByRole("link", { name: "Partes iguales, solo con el total" }).click();
  const save = page.getByRole("button", { name: "Todo bien, crear la salida" });
  const total = page.getByLabel("Total de la boleta");
  await total.fill("65000000000000");
  await expect(page.getByText(limit)).toBeVisible();
  await expect(save).toBeDisabled();
  await total.fill("100000001");
  await expect(save).toBeDisabled();
  await total.fill("100000000");
  await expect(page.getByText(limit)).toBeHidden();

  await page.getByRole("button", { name: "Por ítem" }).click();
  await page.getByLabel("Detalle").fill("Pizza");
  await page.getByLabel("Monto", { exact: true }).fill("100000001");
  await expect(page.getByLabel("Monto", { exact: true })).toHaveAccessibleDescription(limit);
  await page.getByLabel("Total impreso en la boleta").fill("100000001");
  await expect(save).toBeDisabled();
  await page.getByRole("button", { name: "Partes iguales" }).click();
  await total.fill("100000000");

  // Si la base rechaza igual un monto, se explica el límite; cualquier otro rechazo da un texto fijo.
  let failure = { code: "22003", message: 'value "65000000000000" is out of range for type integer' };
  await page.route("**/api/data/rpc/replace_receipt", (route) => route.fulfill({ status: 400, json: failure }));
  await save.click();
  await expect(page.locator(".error")).toHaveText(limit);
  failure = { code: "23502", message: 'null value in column "name" of relation "items" violates not-null constraint' };
  await save.click();
  await expect(page.locator(".error")).toHaveText("No pudimos guardar la boleta. Intenta de nuevo.");

  await page.unroute("**/api/data/rpc/replace_receipt");
  await save.click();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await expect(yourPart(page)).toContainText("$100.000.000");
});

test("Review blocks named items without an amount but saves with a blank row", async ({ page }) => {
  await createBill(page);
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await page.getByLabel("Nombre de la salida").fill("Cena de prueba");
  await fillItem(page, "Pizza", "8000");

  const total = page.getByLabel("Total impreso en la boleta");
  const add = page.getByRole("button", { name: "Agregar un ítem que falta" });
  const save = page.getByRole("button", { name: "Todo bien, crear la salida" });
  await total.fill("8000");
  await add.click();
  await page.getByLabel("Detalle").fill("Jugo");
  await expect(save).toBeDisabled();
  await expect(page.getByLabel("Monto", { exact: true })).toHaveAccessibleDescription("Falta el monto");

  await page.getByLabel("Monto", { exact: true }).fill("0");
  await page.getByRole("button", { name: "Listo", exact: true }).click();
  const jugo = page.getByRole("button", { name: "Editar Jugo" });
  await expect(jugo).toHaveAccessibleDescription("Falta el monto");
  await expect(save).toBeDisabled();
  await jugo.click();
  await fillItem(page, "Jugo", "2000");
  await total.fill("10000");
  await expect(save).toBeEnabled();

  await add.click();
  await page.getByLabel("Detalle").fill("Postre");
  await expect(save).toBeDisabled();
  await page.getByRole("button", { name: "Quitar" }).click();
  await expect(save).toBeEnabled();
  await add.click();
  await save.click();
  await expect(page.getByRole("img", { name: "Código QR para entrar a Cena de prueba" })).toBeVisible();
  await page.getByRole("link", { name: "Volver a revisar la boleta" }).click();
  await expect(page.getByRole("button", { name: "Editar Pizza" })).toBeVisible();
  await expect(jugo).toBeVisible();
  await expect(page.getByText("2 ítems", { exact: true })).toBeVisible();
});

test("manual bill, live claims between two people, closure and persistent history", async ({ page, browser, baseURL }) => {
  await createBill(page);
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await page.getByLabel("Nombre de la salida").fill("Cena de prueba");
  await fillItem(page, "Pizza", "8000");
  await page.getByRole("button", { name: "Agregar un ítem que falta" }).click();
  await fillItem(page, "Jugo", "2000");
  const total = page.getByLabel("Total impreso en la boleta");
  const save = page.getByRole("button", { name: "Todo bien, crear la salida" });
  await total.fill("11000");
  await expect(page.getByText(/Faltan .* para cuadrar/)).toBeVisible();
  await expect(save).toBeDisabled();
  await total.fill("10000");
  await expect(page.getByText("Cuadra con la boleta")).toBeVisible();
  await save.click();

  await expect(page.getByRole("img", { name: "Código QR para entrar a Cena de prueba" })).toBeVisible();
  const code = await page.locator(".qr-code").textContent();
  expect(code).toMatch(/^[A-F0-9]{6}$/);
  const guestContext = await browser.newContext();
  try {
    const guest = await guestContext.newPage();
    await guest.goto(`${baseURL}/m/${code}`);
    await guest.getByLabel("Tu nombre").fill("Pablo");
    await guest.getByRole("button", { name: "Entrar", exact: true }).click();
    await openReceipt(guest);
    await expect(page.getByText("Pablo", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Ir a la salida" }).click();
    await openReceipt(page);

    const guestPizza = item(guest, "Pizza");
    const hostPizza = item(page, "Pizza");
    await guest.route("**/api/data/claims**", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      await route.fulfill({ status: 400, json: { message: "No se pudo guardar" } });
    });
    await guestPizza.getByRole("button", { name: "Es mío" }).click();
    await expect(guest.getByText("No pudimos guardar el cambio. Intenta de nuevo.")).toBeVisible();
    await expect(guestPizza.getByRole("button", { name: "Es mío" })).toBeEnabled();
    await expect(hostPizza.getByText("Sin asignar")).toBeVisible();
    await guest.unroute("**/api/data/claims**");

    await guestPizza.getByRole("button", { name: "Es mío" }).click();
    await expect(hostPizza.getByRole("button", { name: "Sumarme a Pizza, que tiene Pablo" })).toBeVisible();
    await guestPizza.getByRole("button", { name: "Quitar mi parte de Pizza" }).click();
    await expect(hostPizza.getByRole("button", { name: "Es mío" })).toBeVisible();
    await hostPizza.getByRole("button", { name: "Es mío" }).click();
    await expect(guestPizza.getByRole("button", { name: "Sumarme a Pizza, que tiene Cata" })).toBeVisible();
    await item(guest, "Jugo").getByRole("button", { name: "Es mío" }).click();
    await closeTable(page);
    for (const [person, paid] of [[page, /Pagaste .*8\.000/], [guest, /Pagaste .*2\.000/]] as const) {
      await expect(person.getByRole("heading", { name: "Salida cerrada" })).toBeVisible();
      await person.getByRole("link", { name: "Mis salidas" }).click();
      await person.reload();
      await expect(person.getByRole("heading", { name: "Mis salidas" })).toBeVisible();
      const entry = person.getByRole("region", { name: "Anteriores" }).getByRole("link", { name: /Cena de prueba/ });
      await expect(entry).toContainText(paid);

      // Al volver a la app se abre la landing y Mis salidas queda a un toque.
      await person.goto("/");
      await person.reload();
      await person.getByRole("link", { name: "Mis salidas", exact: true }).click();
      await expect(entry).toContainText(paid);
      await person.getByRole("link", { name: "Cómo funciona" }).click();
      await expect(person.getByRole("heading", { name: /La boleta es de todos/ })).toBeVisible();
      await person.getByRole("link", { name: "Mis salidas", exact: true }).click();
      await entry.click();
      await expect(person.getByRole("heading", { name: "Salida cerrada" })).toBeVisible();
    }
  } finally {
    await guestContext.close();
  }
});

test("receipt edits preserve claims and require confirmation to remove a claimed item", async ({ page, browser, baseURL }, testInfo) => {
  await createBill(page);
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await page.getByLabel("Nombre de la salida").fill("Cena compartida");
  await fillItem(page, "Pizza", "8000");
  const add = page.getByRole("button", { name: "Agregar un ítem que falta" });
  await add.click();
  await fillItem(page, "Jugo", "2000");
  const total = page.getByLabel("Total impreso en la boleta");
  const save = page.getByRole("button", { name: "Todo bien, crear la salida" });
  const back = page.getByRole("link", { name: "Volver a revisar la boleta" });
  await total.fill("10000");
  await save.click();
  const code = await page.locator(".qr-code").textContent();

  const guestContext = await browser.newContext();
  try {
    const guest = await guestContext.newPage();
    await guest.goto(`${baseURL}/m/${code}`);
    await guest.getByLabel("Tu nombre").fill("Pablo");
    await guest.getByRole("button", { name: "Entrar", exact: true }).click();
    await openReceipt(guest);
    const claim = async (name: string) => {
      const saved = guest.waitForResponse((res) => res.request().method() === "POST" && res.url().includes("/api/data/claims"));
      await item(guest, name).getByRole("button", { name: "Es mío" }).click();
      expect((await saved).ok()).toBeTruthy();
    };
    await claim("Pizza");

    await back.click();
    await page.getByRole("button", { name: "Editar Pizza" }).click();
    await fillItem(page, "Pizza familiar", "8000");
    await save.click();
    await expect(back).toBeVisible();
    await guest.reload();
    await expect(item(guest, "Pizza familiar").getByRole("button", { name: "Quitar mi parte de Pizza familiar" })).toBeVisible();
    await guest.screenshot({ path: testInfo.outputPath("claims-preserved.png") });

    await back.click();
    await page.getByRole("button", { name: "Editar Jugo" }).click();
    await page.getByRole("button", { name: "Quitar" }).click();
    await add.click();
    await fillItem(page, "Agua", "3000");
    await total.fill("11000");
    await claim("Jugo");
    await save.click();
    const warning = page.getByRole("dialog", { name: "¿Quitar ítems ya elegidos?" });
    await expect(warning).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("confirm-claim-removal.png") });
    await warning.getByRole("button", { name: "Cancelar" }).click();
    await expect(warning).toBeHidden();
    await guest.reload();
    await expect(item(guest, "Jugo").getByRole("button", { name: "Quitar mi parte de Jugo" })).toBeVisible();
    await expect(item(guest, "Agua")).toHaveCount(0);

    await save.click();
    await warning.getByRole("button", { name: "Quitar ítems y guardar" }).click();
    await expect(back).toBeVisible();
    await guest.reload();
    await expect(item(guest, "Agua")).toBeVisible();
    await expect(item(guest, "Jugo")).toHaveCount(0);
    await expect(item(guest, "Pizza familiar").getByRole("button", { name: "Quitar mi parte de Pizza familiar" })).toBeVisible();
  } finally {
    await guestContext.close();
  }
});

for (const ordering of ["close first", "unclaim sole owner first", "unclaim shared owner first"] as const) {
  test(`close and unclaim use the same claim state: ${ordering}`, async ({ page, browser, baseURL }) => {
    await createBill(page);
    await page.getByRole("link", { name: "Anotar a mano" }).click();
    await fillItem(page, "Pizza", "8000");
    await page.getByLabel("Total impreso en la boleta").fill("8000");
    await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
    const code = await page.locator(".qr-code").textContent();
    expect(code).toMatch(/^[A-F0-9]{6}$/);

    const guestContext = await browser.newContext();
    const held = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    try {
      const guest = await guestContext.newPage();
      await guest.goto(`${baseURL}/m/${code}`);
      await guest.getByLabel("Tu nombre").fill("Pablo");
      await guest.getByRole("button", { name: "Entrar", exact: true }).click();
    await openReceipt(guest);
      await expect(page.getByText("Pablo", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Ir a la salida" }).click();
    await openReceipt(page);

      const hostPizza = item(page, "Pizza");
      const guestPizza = item(guest, "Pizza");
      await guestPizza.getByRole("button", { name: "Es mío" }).click();
      await expect(hostPizza.getByRole("button", { name: "Sumarme a Pizza, que tiene Pablo" })).toBeVisible({ timeout: 10_000 });
      if (ordering === "unclaim shared owner first") {
        await hostPizza.getByRole("button", { name: "Sumarme a Pizza, que tiene Pablo" }).click();
        await expect(guestPizza.getByRole("button", { name: "Entre 2 personas" })).toBeVisible({ timeout: 10_000 });
        await expect(hostPizza.getByRole("button", { name: "Entre 2 personas" })).toBeVisible({ timeout: 10_000 });
      }

      await openTab(page, "Resumen");
      const unclaim = guestPizza.getByRole("button", { name: "Quitar mi parte de Pizza" });
      const close = page.getByRole("button", { name: "Cerrar salida" });
      const closeFirst = ordering === "close first";
      const claimsURL = "**/api/data/claims**";
      const closeURL = "**/api/data/rpc/close_bill";
      await (closeFirst ? guest : page).route(closeFirst ? claimsURL : closeURL, async (route) => {
        if (route.request().method() === (closeFirst ? "DELETE" : "POST")) {
          held.resolve();
          await release.promise;
        }
        await route.continue();
      });
      const unclaimResponse = guest.waitForResponse((res) => res.url().includes("/api/data/claims?") && res.request().method() === "DELETE");
      const closeResponse = page.waitForResponse(closeURL);
      if (closeFirst) {
        await unclaim.click();
        await held.promise;
        await close.click();
        await page.getByRole("dialog").getByRole("button", { name: /^Sí, / }).click();
        expect((await closeResponse).ok()).toBe(true);
        release.resolve();
        const response = await unclaimResponse;
        expect(response.status()).toBe(400);
        expect(await response.json()).toMatchObject({ message: "bill closed" });
        await expect(guest.getByRole("alert")).toHaveText("La salida ya está cerrada.");
        await guest.reload();
        await expect(guest.getByRole("heading", { name: "Salida cerrada" })).toBeVisible();
        await expect(guestPizza.getByText("Sin asignar")).not.toBeVisible();
      } else {
        await close.click();
        await page.getByRole("dialog").getByRole("button", { name: /^Sí, / }).click();
        await held.promise;
        await unclaim.click();
        expect((await unclaimResponse).ok()).toBe(true);
        release.resolve();
        const response = await closeResponse;
        expect(response.status()).toBe(400);
        expect(await response.json()).toMatchObject({
          message: ordering === "unclaim sole owner first" ? "unclaimed items" : "claims changed",
        });
        await expect(page.getByRole("alert")).toBeVisible();
        await expect(page.getByRole("heading", { name: "Salida cerrada" })).not.toBeVisible();
      }
    } finally {
      release.resolve();
      await guestContext.close();
    }
  });
}

test("the host can close a table in a browser that blocks native dialogs", async ({ page }) => {
  await page.addInitScript(() => { window.confirm = () => false; });
  await page.setViewportSize({ width: 390, height: 844 });
  await createBill(page);
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await fillItem(page, "Pizza", "8000");
  await page.getByLabel("Total impreso en la boleta").fill("8000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  const close = page.getByRole("button", { name: "Cerrar salida" });
  await openTab(page, "Resumen");
  await expect(page.getByRole("region", { name: "Cerrar salida" })).toContainText("1 sin asignar");
  await expect(close).toHaveCount(0);
  await page.getByRole("link", { name: "Ir a Boletas" }).click();
  await expect(tableNav(page).getByRole("link", { name: "Boletas, 1 sin asignar" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Boletas (1)" })).toBeVisible();
  await expect(item(page, "Pizza")).toHaveCount(0);
  await openReceipt(page);
  await item(page, "Pizza").getByRole("button", { name: "Es mío" }).click();
  await openTab(page, "Resumen");
  await expect(close).toBeInViewport({ ratio: 1 });
  await close.click();

  const sheet = page.getByRole("dialog", { name: "¿Cerrar la salida?" });
  await sheet.getByRole("button", { name: "Cancelar" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(close).toBeFocused();

  await page.route("**/api/data/rpc/close_bill", (route) => route.fulfill({ status: 400, json: { message: "claims changed" } }), { times: 1 });
  await close.click();
  await sheet.getByRole("button", { name: "Sí, cerrar" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Alguien cambió sus gastos. Revisa los montos y vuelve a cerrar.");
  await expect(sheet.getByRole("alert")).toBeInViewport();
  await sheet.getByRole("button", { name: "Sí, cerrar" }).click();
  await expect(page.getByRole("heading", { name: "Salida cerrada" })).toBeVisible();
  await expect(sheet).toHaveCount(0);
});

test("cannot close an open bill with no items", async ({ page, request }) => {
  const created = page.waitForResponse("**/api/data/rpc/create_bill");
  await createBill(page);
  const response = await created;
  const { id, host_id } = await response.json();
  const { cookie, origin } = await response.request().allHeaders();
  const headers = { cookie, origin };
  const receiptURL = new URL("/api/data/rpc/replace_receipt", response.url());
  const opened = await request.post(receiptURL.href, {
    headers,
    data: { p_bill_id: id, p_items: [], p_receipt: { status: "open", currency: "CLP", discount_total: 0, total: 0 } },
  });
  expect(opened.ok()).toBe(true);

  const closeURL = new URL("/api/data/rpc/close_bill", receiptURL);
  const closed = await request.post(closeURL.href, {
    headers,
    data: { b: id, amounts: { [host_id]: 0 }, claim_snapshot: {} },
  });
  expect(closed.status()).toBe(400);
  expect(await closed.json()).toMatchObject({ message: "unclaimed items" });
});

test("the app opens on the landing without a spinner, and outings are one tap away", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".logo-loader")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /La boleta es de todos/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Nueva salida" }).first()).toBeInViewport();
  await expect(page.getByRole("link", { name: "Mis salidas", exact: true })).toBeInViewport();
  await page.getByRole("link", { name: "Mis salidas", exact: true }).click();
  await expect(page).toHaveURL(/\/salidas$/);
  await expect(page.getByRole("heading", { name: "Mis salidas" })).toBeVisible();
  await expect(page.getByText("Todavía no tienes salidas.")).toBeVisible();
  await page.getByRole("link", { name: "Cómo funciona" }).click();
  await expect(page).toHaveURL(/\/como-funciona$/);
  await expect(page.getByRole("heading", { name: /La boleta es de todos/ })).toBeVisible();
  await page.getByRole("link", { name: "Mis salidas", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Mis salidas" })).toBeVisible();

  // Los links guardados a la dirección anterior siguen funcionando.
  await page.goto("/#/salidas");
  await expect(page).toHaveURL(/\/salidas$/);
  await expect(page.getByRole("heading", { name: "Mis salidas" })).toBeVisible();
});

test("the table keeps its round bubbles, the back link and the code in view, from the receipts down to their items", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await createBill(page);
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await page.getByLabel("Nombre de la salida").fill("Pizzería");
  await fillItem(page, "Pizza", "8000");
  await page.getByLabel("Total impreso en la boleta").fill("8000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  const code = await page.locator(".qr-code").textContent();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await page.getByRole("button", { name: "Agregar otra boleta" }).click();
  await page.getByRole("link", { name: "Partes iguales, solo con el total" }).click();
  await page.getByLabel("Nombre de la boleta").fill("Bebidas");
  await page.getByLabel("Total de la boleta").fill("6000");
  await page.getByRole("button", { name: "Agregar a la salida" }).click();

  await expect(page.getByRole("heading", { name: "Boletas (2)" })).toBeVisible();
  await expect(item(page, "Pizza")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await openReceipt(page, "Pizzería");
  await expect(item(page, "Pizza")).toBeVisible();
  // La propina cabe en una línea y llega al borde derecho de su recuadro.
  const tip = page.getByRole("group", { name: "Propina de Pizzería" });
  const [first, last] = await Promise.all(["0%", "Otra"].map((name) => tip.getByRole("button", { name, exact: true }).boundingBox()));
  const facts = (await page.locator(".receipt-facts").boundingBox())!;
  expect(last!.y).toBe(first!.y);
  expect(facts.x + facts.width - last!.x - last!.width).toBeLessThan(20);
  await page.screenshot({ path: testInfo.outputPath("detalle.png") });
  await openTab(page, "Boletas");
  await expect(page.getByRole("heading", { name: "Boletas (2)" })).toBeVisible();

  await openTab(page, "Juegos");
  // Los botones van al final, después de las opciones, y las burbujas no los tapan.
  const start = page.getByRole("button", { name: "Iniciar Reflejos" });
  await start.click({ trial: true });
  const option = (await page.locator(".lobby-players .list-row").last().boundingBox())!;
  expect((await start.boundingBox())!.y).toBeGreaterThan(option.y + option.height);
  const startBox = (await start.boundingBox())!;
  expect(startBox.y + startBox.height).toBeLessThan((await page.locator(".bubble-circle").first().boundingBox())!.y);

  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    for (const tab of ["Boletas", "Resumen", "Juegos", "QR"] as const) {
      await openTab(page, tab);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await expect(page.locator(".table-top").getByRole("link", { name: "Mis salidas" })).toBeInViewport({ ratio: 1 });
      await expect(tableNav(page).getByRole("link", { name: "Salidas" })).toHaveCount(0);
      await expect(page.locator(".table-top .pill")).toBeInViewport({ ratio: 1 });
      await expect(page.locator(".table-top .pill")).toContainText(code);
      await expect(page.locator(".table-top .pill")).not.toContainText("persona");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      if (width <= 390) {
        expect((await page.locator(".table-top > div").first().boundingBox())!.height).toBeLessThanOrEqual(60);
      }
      const circles = page.locator(".bubble-circle");
      await expect(circles).toHaveCount(4);
      const boxes = await circles.evaluateAll((all) => all.map((el) => el.getBoundingClientRect().toJSON()));
      boxes.forEach((box, i) => {
        expect(box.width).toBeCloseTo(box.height, 0);
        expect(box.x).toBeGreaterThan(i ? boxes[i - 1].right : 0);
        expect(box.right).toBeLessThan(width);
      });
      // El final de la pantalla no queda tapado por las burbujas.
      const end = await page.locator(".table-shell > .app > :last-child").evaluate((el) => el.getBoundingClientRect().bottom);
      expect(end).toBeLessThanOrEqual(boxes[0].y);
      await page.screenshot({ path: testInfo.outputPath(`${width}-${tab}.png`) });
    }
  }
  await page.getByRole("link", { name: "Mis salidas" }).click();
  await expect(page.getByRole("heading", { name: "Mis salidas" })).toBeVisible();
});

test("closes with the latest completed surcharge and ignores scores submitted after close", async ({ page, browser, baseURL }) => {
  await createBill(page);
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await page.getByLabel("Nombre de la salida").fill("Cena con recargo");
  await fillItem(page, "Pizza", "8000");
  await page.getByRole("button", { name: "Agregar un ítem que falta" }).click();
  await fillItem(page, "Jugo", "2000");
  await page.getByLabel("Total impreso en la boleta").fill("10000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  const code = await page.locator(".qr-code").textContent();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await expect(page.getByRole("heading", { name: "Elige tus gastos" })).toBeVisible();
  const salida = page.url();
  const ranking = `${salida}/minijuegos`;
  const billId = salida.split("/").at(-1);

  async function rpcAs(p: Page) {
    const [req] = await Promise.all([
      p.waitForRequest((r) => r.url().includes("/api/data/game_scores")),
      p.goto(ranking),
    ]);
    const { cookie } = await req.allHeaders();
    const origin = new URL(req.url()).origin;
    return async (name: string, data: object) => {
      const url = new URL(`/api/data/rpc/${name}`, req.url()).href;
      const res = await p.request.post(url, { data, headers: { cookie, origin } });
      expect(res.ok()).toBe(true);
      return res.json();
    };
  }

  const guestContext = await browser.newContext();
  try {
    const guest = await guestContext.newPage();
    await guest.goto(`${baseURL}/m/${code}`);
    await guest.getByLabel("Tu nombre").fill("Pablo");
    await guest.getByRole("button", { name: "Entrar", exact: true }).click();
    await openReceipt(page);
    await openReceipt(guest);
    await item(page, "Pizza").getByRole("button", { name: "Es mío" }).click();
    await item(guest, "Jugo").getByRole("button", { name: "Es mío" }).click();

    const [hostRpc, guestRpc] = await Promise.all([rpcAs(page), rpcAs(guest)]);
    const round = { p_bill_id: billId, p_game: "reflejos", p_castigo_kind: "recargo", p_castigo_pct: 10 };
    const first = await hostRpc("create_game_round", round);
    await hostRpc("submit_game_score", { p_round_id: first.id, p_score_ms: 200 });
    await guestRpc("submit_game_score", { p_round_id: first.id, p_score_ms: 400 });
    const second = await hostRpc("create_game_round", round);
    await hostRpc("submit_game_score", { p_round_id: second.id, p_score_ms: 400 });

    const payout = guest.getByRole("region", { name: "Resultado del recargo" });
    // Pablo no jugó la segunda ronda: la app lo lleva a jugarla una vez y después lo deja mirar el ranking.
    await guest.goto(ranking);
    await expect(guest.locator(".game")).toBeVisible();
    await guest.goto(ranking);
    await expect(payout).toContainText("+$200");
    const before = await payout.innerText();
    await page.goto(salida);
    await openTab(page, "Resumen");
    await guest.goto(`${salida}/resumen`);

    // Antes de cerrar, los dos ven lo mismo que se va a guardar.
    await expect(yourPart(page)).toContainText("$7.800");
    await expect(yourPart(page)).toContainText("Consumo $8.000 − descuento $200");
    await expect(yourPart(guest)).toContainText("$2.200");
    await expect(yourPart(guest)).toContainText("Consumo $2.000 + recargo $200");
    const owes = (p: Page, name: string) => p.getByRole("region", { name: "Cada uno debe" }).locator(".debe-row").filter({ hasText: name });
    await expect(owes(page, "Pablo")).toContainText("$2.200");
    await expect(owes(guest, "Cata")).toContainText("$7.800");

    await page.getByRole("button", { name: "Cerrar salida" }).click();
    const dialog = page.getByRole("dialog");
    const each = dialog.getByLabel("Cada uno paga, con el juego");
    await expect(each).toHaveText("Tú − descuento $200$7.800Pablo + recargo $200$2.200");

    // Si las rondas cambian sin que el aviso haya llegado, no se guarda un monto que nadie vio.
    await page.route("**/api/data/game_rounds?**", (route) => route.fulfill({ json: [] }), { times: 1 });
    await dialog.getByRole("button", { name: "Sí, cerrar" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Los montos cambiaron por el juego. Revísalos y vuelve a cerrar.");
    await expect(each).toHaveText("Tú − descuento $200$7.800Pablo + recargo $200$2.200");
    await dialog.getByRole("button", { name: "Sí, cerrar" }).click();
    const paid = page.getByRole("region", { name: "Cada uno paga" });
    await expect(paid.locator(".debe-row").filter({ hasText: "Tú" })).toContainText("$7.800");
    await expect(paid.locator(".debe-row").filter({ hasText: "Pablo" })).toContainText("$2.200");

    await expect(guest.getByRole("region", { name: "Cada uno paga" })).toBeVisible();
    await expect(yourPart(guest)).toContainText("$2.200");
    await guest.goto(ranking);
    await expect.poll(() => payout.innerText()).toBe(before);
    await guestRpc("submit_game_score", { p_round_id: second.id, p_score_ms: 200 });
    const third = await hostRpc("create_game_round", round);
    await hostRpc("submit_game_score", { p_round_id: third.id, p_score_ms: 400 });
    await guestRpc("submit_game_score", { p_round_id: third.id, p_score_ms: 200 });
    await guest.reload();
    await expect.poll(() => payout.innerText()).toBe(before);
    await page.reload();
    await expect(paid.locator(".debe-row").filter({ hasText: "Tú" })).toContainText("$7.800");
  } finally {
    await guestContext.close();
  }
});

test("outing history shows a load error and can be retried", async ({ page }) => {
  let attempts = 0;
  await page.route("**/api/session", (route) => route.fulfill({ json: { uid: "fixture-host" } }));
  await page.route("**/api/data/group_members?**", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/data/bill_members?**", async (route) => {
    if (!new URL(route.request().url()).searchParams.has("user_id")) return route.continue();
    attempts += 1;
    if (attempts === 1) {
      return route.fulfill({ status: 400, json: { message: "No se pudieron consultar las membresías" } });
    }
    await route.fulfill({ json: [{
      is_host: true, amount_due: 8000, joined_at: "2025-01-01T11:00:00Z",
      bill: {
        id: "00000000-0000-0000-0000-000000000001", code: "ABCDEF", merchant: "Cena de prueba",
        status: "closed", total: 8000, currency: "CLP", tip_pct: 0,
        created_at: "2025-01-01T11:00:00Z", closed_at: "2025-01-01T12:00:00Z", members: [{ user_id: "fixture-host" }],
      },
    }] });
  });

  await page.goto("/salidas");
  await expect(page.getByRole("heading", { name: "Mis salidas" })).toBeVisible();
  await expect(page.getByText("Todavía no tienes salidas.")).toBeHidden();
  await expect(page.getByRole("alert")).toHaveText("No pudimos cargar tus salidas.");

  await page.getByRole("button", { name: "Reintentar", exact: true }).click();
  await expect(page.getByRole("region", { name: "Anteriores" }).getByRole("link", { name: /Cena de prueba/ })).toBeVisible();
  await expect(page.getByRole("alert")).toBeHidden();
  expect(attempts).toBe(2);
});

test("a failed session can be retried and the presentation stays reachable", async ({ page }) => {
  let failing = true;
  await page.route("**/api/session", (route) => failing
    ? route.fulfill({ status: 400, json: { message: "No se pudo iniciar sesión" } })
    : route.continue());
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /La boleta es de todos/ })).toBeVisible();
  await page.goto("/salidas");
  await expect(page.getByRole("alert")).toHaveText("No pudimos revisar tu sesión. Intenta de nuevo.");
  await page.getByRole("link", { name: "Cómo funciona" }).click();
  await expect(page.getByRole("heading", { name: /La boleta es de todos/ })).toBeVisible();
  await page.goBack();
  failing = false;
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByRole("heading", { name: "Mis salidas" })).toBeVisible();
});

test("keeps the mobile QR invite available after the last claim until the bill closes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await createBill(page);
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await fillItem(page, "Pizza", "8000");
  await page.getByLabel("Total impreso en la boleta").fill("8000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  const code = await page.locator(".qr-code").textContent();
  await page.getByRole("button", { name: "Ir a la salida" }).click();

  const invite = tableNav(page).getByRole("link", { name: "QR" });
  await expect(invite).toBeInViewport();
  await openReceipt(page);
  await item(page, "Pizza").getByRole("button", { name: "Es mío" }).click();
  await openTab(page, "QR");
  await expect(page.getByText("Salida lista · en vivo")).toBeVisible();
  await expect(page.getByRole("img", { name: /Código QR para entrar a / })).toBeVisible();
  await expect(page.locator(".qr-code")).toHaveText(code!);
  await expect(page.getByRole("button", { name: "Copiar código" })).toBeVisible();
  await expect(page.getByText("Paso 3 de 3")).toHaveCount(0);
  await openTab(page, "Boletas");

  const qrName = `Código QR para entrar a la salida ${code}`;
  await page.setViewportSize({ width: 1366, height: 900 });
  await expect(page.getByRole("img", { name: qrName })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await closeTable(page);
  await expect(page.getByRole("heading", { name: "Salida cerrada" })).toBeVisible();
  await expect(invite).toHaveCount(0);
  await page.setViewportSize({ width: 1366, height: 900 });
  await openTab(page, "Boletas");
  await expect(page.getByRole("img", { name: qrName })).toHaveCount(0);
});

test("submits the latest invite code after changing links in the same tab", async ({ page }) => {
  await page.route("**/api/session/guest", (route) =>
    route.fulfill({ json: { uid: "fixture-guest" } }));
  await page.route("**/api/data/rpc/join_bill", (route) =>
    route.fulfill({ status: 400, json: { message: "not found" } }),
  );

  await page.goto("/m/A1B2C3");
  await expect(page.getByText("Código A1B2C3", { exact: true })).toBeVisible();
  await page.getByLabel("Tu nombre").fill("Pablo");

  await page.evaluate(() => {
    history.pushState(null, "", "/m/D4E5F6");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(page.getByText("Código D4E5F6", { exact: true })).toBeVisible();

  const submission = page.waitForRequest("**/api/data/rpc/join_bill");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  expect((await submission).postDataJSON()).toEqual({ bill_code: "D4E5F6", member_name: "Pablo" });
});

test("aligns split and claim actions beside long item titles on mobile", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await createBill(page);
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  const sharedName = "GitHub Copilot Business";
  const guestName = "Midjourney Standard";
  await fillItem(page, sharedName, "8000");
  await page.getByRole("button", { name: "Agregar un ítem que falta" }).click();
  await fillItem(page, guestName, "2000");
  await page.getByLabel("Total impreso en la boleta").fill("10000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  const code = await page.locator(".qr-code").textContent();
  expect(code).toMatch(/^[A-F0-9]{6}$/);

  const guestContext = await browser.newContext();
  try {
    const guest = await guestContext.newPage();
    await guest.goto(`${baseURL}/m/${code}`);
    await guest.getByLabel("Tu nombre").fill("Pablo");
    await guest.getByRole("button", { name: "Entrar", exact: true }).click();
    await openReceipt(guest);
    await item(guest, guestName).getByRole("button", { name: "Es mío" }).click();
    await expect(page.getByText("Pablo", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Ir a la salida" }).click();
    await openReceipt(page);

    const shared = item(page, sharedName);
    await shared.getByRole("button", { name: `Dividir ${sharedName}` }).click();
    const editor = shared.getByRole("group", { name: `¿Quiénes comparten ${sharedName}?` });
    await editor.getByRole("button", { name: "Seleccionar a todos" }).click();
    await editor.getByRole("button", { name: "Guardar división" }).click();

    const variants = [
      [shared, sharedName, [`Quitar mi parte de ${sharedName}`, `Editar división de ${sharedName}`]],
      [item(page, guestName), guestName, [`Sumarme a ${guestName}, que tiene Pablo`, `Dividir ${guestName}`]],
    ] as const;
    for (const [row, title, labels] of variants) {
      const actions = labels.map((name) => row.getByRole("button", { name, exact: true }));
      for (const action of actions) await expect(action).toBeVisible();
      const titleBox = (await row.getByText(title, { exact: true }).boundingBox())!;
      const boxes = await Promise.all(actions.map((action) => action.boundingBox()));
      for (const box of boxes) {
        expect(box!.x).toBeGreaterThan(titleBox.x + titleBox.width);
        expect(box!.y).toBeCloseTo(titleBox.y, 0);
      }
    }
  } finally {
    await guestContext.close();
  }
});

test("only the host previews and edits a three-person split and other members update live", async ({ page, browser, baseURL, request }) => {
  await createBill(page);
  await page.getByRole("link", { name: /Anotar a mano/ }).click();
  await page.getByLabel("Nombre de la salida").fill("Pizza entre amigos");
  await fillItem(page, "Pizza", "8000");
  await page.getByLabel("Total impreso en la boleta").fill("8000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  const code = await page.locator(".qr-code").textContent();
  expect(code).toMatch(/^[A-F0-9]{6}$/);

  const guestContexts = await Promise.all([browser.newContext(), browser.newContext()]);
  try {
    const [{ guest: pablo, items: pabloItems }] = await Promise.all(guestContexts.map(async (context, i) => {
      const guest = await context.newPage();
      await guest.goto(`${baseURL}/m/${code}`);
      await guest.getByLabel("Tu nombre").fill(i === 0 ? "Pablo" : "Sofi");
      const items = guest.waitForResponse((res) => res.url().includes("/api/data/items?") && res.ok());
      await guest.getByRole("button", { name: "Entrar", exact: true }).click();
      return { guest, items: await items };
    }));
    await expect(page.getByText("Sofi", { exact: true })).toBeVisible();
    await expect(page.getByText("Pablo", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Ir a la salida" }).click();

    await openReceipt(page);
    await openReceipt(pablo);
    const hostPizza = item(page, "Pizza");
    const guestPizza = item(pablo, "Pizza");
    const parts = hostPizza.getByRole("list", { name: "Partes de Pizza" });
    await expect(guestPizza.getByText("Sin asignar")).toBeVisible();
    await expect(guestPizza.getByRole("button", { name: "Dividir Pizza" })).toHaveCount(0);
    const [pizza] = await pabloItems.json();
    const { cookie } = await pabloItems.request().allHeaders();
    const headers = { cookie, origin: new URL(pabloItems.url()).origin };
    const claimsURL = new URL("/api/data/claims", pabloItems.url());
    const weightedClaim = await request.post(claimsURL.href, {
      headers,
      data: { item_id: pizza.id, bill_id: pizza.bill_id, shares: 2 },
    });
    expect([403, 409]).toContain(weightedClaim.status());

    await hostPizza.getByRole("button", { name: "Dividir Pizza" }).click();
    const editor = hostPizza.getByRole("group", { name: "¿Quiénes comparten Pizza?" });
    await expect(editor.getByRole("checkbox", { name: /Tú/ })).toBeChecked();
    await editor.getByRole("button", { name: "Seleccionar a todos" }).click();
    await expect(editor.getByText(/2\.667/)).toHaveCount(2);
    await expect(editor.getByText(/2\.666/)).toHaveCount(1);
    await expect(guestPizza.getByText("Sin asignar")).toBeVisible();
    const hostSplit = page.waitForResponse((res) => res.url().endsWith("/api/data/rpc/split_item"));
    await editor.getByRole("button", { name: "Guardar división" }).click();
    await expect(guestPizza.getByText("Entre 3 personas")).toBeVisible();
    const hostShares = hostPizza.getByRole("button", { name: "Entre 3 personas" });
    const guestShares = guestPizza.getByRole("button", { name: "Entre 3 personas" });
    const guestParts = guestPizza.getByRole("list", { name: "Partes de Pizza" });
    await expect(guestShares).toHaveAttribute("aria-expanded", "false");
    await expect(guestParts).toBeHidden();
    await guestShares.click();
    await expect(guestShares).toHaveAttribute("aria-expanded", "true");
    await expect(guestParts.getByRole("listitem")).toHaveCount(3);
    await expect(guestParts).toContainText("Cata");
    await expect(guestParts).toContainText("Sofi");
    await expect(guestParts).toContainText("Tú");
    await guestShares.click();
    await expect(guestShares).toHaveAttribute("aria-expanded", "false");
    await expect(guestParts).toBeHidden();
    await expect(parts).toBeHidden();
    await hostShares.click();
    await expect(parts.getByRole("listitem")).toHaveCount(3);
    await expect(parts.getByText(/2\.667/)).toHaveCount(2);
    await expect(parts.getByText(/2\.666/)).toHaveCount(1);
    await expect(guestPizza.getByRole("button", { name: "Editar división de Pizza" })).toHaveCount(0);

    const { users } = (await hostSplit).request().postDataJSON();
    const denied = await request.post(new URL("/api/data/rpc/split_item", pabloItems.url()).href, {
      headers,
      data: { it: pizza.id, users: users.slice(0, 1) },
    });
    expect(denied.status()).toBe(400);
    expect(await denied.json()).toMatchObject({ message: "not host" });
    claimsURL.searchParams.set("item_id", `eq.${pizza.id}`);
    const reweighted = await request.patch(claimsURL.href, {
      headers: { ...headers, prefer: "return=representation" },
      data: { shares: 2 },
    });
    expect(reweighted.status()).toBe(404);
    expect(await reweighted.json()).toMatchObject({ error: "Ruta no disponible." });

    await hostPizza.getByRole("button", { name: "Editar división de Pizza" }).click();
    await editor.getByRole("checkbox", { name: /Sofi/ }).uncheck();
    await editor.getByRole("button", { name: "Cancelar" }).click();
    await expect(parts.getByRole("listitem")).toHaveCount(3);
    await hostPizza.getByRole("button", { name: "Editar división de Pizza" }).click();
    await expect(editor.getByRole("checkbox", { name: /Sofi/ })).toBeChecked();
    await editor.getByRole("checkbox", { name: /Sofi/ }).uncheck();
    await editor.getByRole("button", { name: "Guardar división" }).click();
    await expect(guestPizza.getByText("Entre 2 personas")).toBeVisible();
    await expect(parts.getByText(/4\.000/)).toHaveCount(2);

    await guestPizza.getByRole("button", { name: "Quitar mi parte de Pizza" }).click();
    await expect(parts.getByRole("listitem")).toHaveCount(1);
    await expect(parts).toContainText(/8\.000/);
    await expect(hostPizza.getByRole("button", { name: /Entre .* personas/ })).toHaveCount(0);
    await guestPizza.getByRole("button", { name: "Sumarme a Pizza, que tiene Cata" }).click();
    await expect(parts.getByText(/4\.000/)).toHaveCount(2);
  } finally {
    await Promise.all(guestContexts.map((context) => context.close()));
  }
});

test("uploads a private receipt and reviews the local transcription", async ({ page, request }) => {
  await createBill(page);
  const uploaded = page.waitForResponse((res) => res.request().method() === "PUT" && res.url().includes("/api/receipts/"), { timeout: 10_000 });
  await page.locator('input[type="file"]').setInputFiles(picture);
  const upload = await uploaded;
  expect(upload.ok()).toBeTruthy();
  const { photoId } = await upload.json();
  const photoURL = `${upload.url()}/${photoId}`;
  expect((await page.request.get(photoURL)).headers()["content-type"]).toBe("image/jpeg");
  expect((await request.get(photoURL)).status()).toBe(401);
  await expect(page.getByRole("heading", { name: "¿Cómo la dividen?" })).toBeVisible();
  const billId = new URL(upload.url()).pathname.split("/")[3];
  const invalid = await page.request.post(new URL("/api/data/rpc/replace_receipt", upload.url()).href, {
    headers: { origin: new URL(upload.url()).origin },
    data: {
      p_bill_id: billId,
      p_items: [{ kind: "item", name: "No guardado", qty: 1, line_total: 4500, position: 0 }],
      p_receipt: { status: "review", merchant: "No guardado", discount_total: null, total: 4500 },
    },
  });
  expect(invalid.ok()).toBeFalsy();
  await expect(page.getByText("$12.000")).toBeVisible();
  await page.getByRole("button", { name: /^Por ítem/ }).click();
  await expect(page.getByRole("heading", { name: "Revisa la boleta" })).toBeVisible();
  await expect(page.getByLabel("Nombre de la salida")).toHaveValue("Boleta de prueba");
  await expect(page.getByRole("button", { name: "Editar Pizza" })).toBeVisible();
  await expect(page.getByText("Cuadra con la boleta")).toBeVisible();
});

test("the photo of a scanned receipt is saved and every member of the outing can open it", async ({ page, browser, baseURL, request }) => {
  await createBill(page);
  await page.locator('input[type="file"]').setInputFiles(picture);
  await expect(page.getByRole("heading", { name: "¿Cómo la dividen?" })).toBeVisible();
  await page.getByRole("button", { name: /^Por ítem/ }).click();
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  const code = await page.locator(".qr-code").textContent();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  const viewed = page.waitForResponse((res) => res.url().endsWith("/photo"));
  await openReceipt(page);
  await expect(page.getByRole("button", { name: /^Ver foto de/ }).locator("img")).toBeVisible();
  await page.getByRole("button", { name: /^Ver foto de/ }).click();
  const photoURL = (await viewed).url();
  await expect(page.getByRole("img", { name: /^Foto de la boleta/ })).toBeVisible();
  expect((await request.get(photoURL)).status()).toBe(401);
  await page.getByRole("button", { name: "Cerrar" }).click();

  const guestContext = await browser.newContext();
  try {
    const guest = await guestContext.newPage();
    await joinAs(guest, baseURL, code, "Pablo");
    await openReceipt(guest);
    await guest.getByRole("button", { name: /^Ver foto de/ }).click();
    await expect(guest.getByRole("img", { name: /^Foto de la boleta/ })).toBeVisible();
  } finally {
    await guestContext.close();
  }
});

test("shows OCR failure and lets the host switch to manual entry", async ({ page }) => {
  await createBill(page);
  await page.route("**/api/receipts/**/parse", (route) =>
    route.fulfill({ status: 500, json: { error: "El lector no está disponible" } }));
  await page.locator('input[type="file"]').setInputFiles(picture);
  await expect(page.getByRole("alert")).toHaveText("No pudimos leer la boleta. Prueba con otra foto o anótala a mano.");
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await expect(page.getByRole("heading", { name: "Anota los gastos" })).toBeVisible();
});

test("explains a photo that is not a receipt and an unreadable HEIC", async ({ page }) => {
  await createBill(page);
  await page.route("**/api/receipts/**/parse", (route) =>
    route.fulfill({ status: 422, json: { error: "Esto no parece una boleta.", code: "not_receipt" } }));
  await page.locator('input[type="file"]').setInputFiles(picture);
  await expect(page.getByRole("alert")).toHaveText("Esto no parece una boleta. Prueba con otra foto o anótala a mano.");
  await page.locator('input[type="file"]').setInputFiles({ name: "boleta.heic", mimeType: "image/heic", buffer: Buffer.from("no es una imagen") });
  await expect(page.getByRole("alert")).toHaveText("No pudimos abrir esa foto. Si es HEIC, guárdala como JPG o súbela como captura de pantalla.");
});

test("creates games, plays multiplayer rounds and persists leaderboards", async ({ page, browser, baseURL }) => {
  test.setTimeout(60_000);
  await createBill(page);
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await page.getByLabel("Nombre de la salida").fill("Noche de juegos");
  await fillItem(page, "Pizza", "8000");
  await page.getByRole("button", { name: "Agregar un ítem que falta" }).click();
  await fillItem(page, "Jugo", "2000");
  await page.getByLabel("Total impreso en la boleta").fill("10000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();

  const code = await page.locator(".qr-code").textContent();
  expect(code).toMatch(/^[A-F0-9]{6}$/);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Compartir link" }).click();
  await expect(page.getByRole("status")).toHaveText("Link copiado");
  const inviteLink = await page.evaluate(() => navigator.clipboard.readText());

  const guestContext = await browser.newContext();
  try {
    const guest = await guestContext.newPage();
    await guest.goto(`${baseURL}/m/${code}`);
    await guest.getByLabel("Tu nombre").fill("Pablo");
    await guest.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page.getByText("Pablo", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Ir a la salida" }).click();

    await openReceipt(page);
    await openReceipt(guest);
    await item(page, "Pizza").getByRole("button", { name: "Es mío" }).click();
    await item(guest, "Jugo").getByRole("button", { name: "Es mío" }).click();

    // El invitado ve la sala, pero no elige el juego ni lo inicia.
    await openTab(guest, "Juegos");
    await expect(guest.getByRole("heading", { name: "Lobby de la salida" })).toBeVisible();
    await expect(guest.getByRole("button", { name: /Iniciar|Cambiar/ })).toHaveCount(0);

    await openTab(page, "Juegos");
    await expect(page.getByRole("heading", { name: "Lobby de la salida" })).toBeVisible();

    // Ronda 1: Pulso con recargo 10%. El invitado ve la elección en vivo.
    await pickGame(page, "Pulso");
    await pickRecargo(page, 10);
    await expect(guest.getByRole("region", { name: "Juego elegido" })).toContainText("Pulso");
    await expect(guest.getByRole("region", { name: "Juego elegido" })).toContainText("Recargo 10% al último");

    // Mientras falte alguien, el anfitrión no puede iniciar.
    const waiting = page.getByRole("button", { name: /Esperando a Pablo \(1\/2\)/ });
    await expect(waiting).toBeDisabled();
    await guest.getByRole("button", { name: "Estoy listo" }).click();
    await expect(page.getByText("Todos listos", { exact: true })).toBeVisible({ timeout: 10_000 });
    await guest.getByRole("button", { name: /Toca para cancelar/ }).click();
    await expect(waiting).toBeDisabled({ timeout: 10_000 });
    await guest.getByRole("button", { name: "Estoy listo" }).click();
    await page.getByRole("button", { name: "Iniciar Pulso" }).click();

    // La cuenta regresiva parte en los dos teléfonos y ambos entran al juego.
    await expect(page.locator(".countdown")).toBeVisible();
    await expect(guest.locator(".countdown")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator(".game")).toBeVisible({ timeout: 10_000 });
    await expect(guest.locator(".game")).toBeVisible({ timeout: 10_000 });

    // Cata juega Pulso (para más tarde -> menor error) y Pablo para apenas arranca (mayor error).
    await page.locator(".game").click();
    await guest.locator(".game").click();
    await expect(page.locator(".game.go")).toBeVisible({ timeout: 5_000 });
    await expect(guest.locator(".game.go")).toBeVisible({ timeout: 5_000 });

    await guest.locator(".game.go").click();
    await page.waitForTimeout(450);
    await page.locator(".game.go").click();

    await expect(page.getByRole("button", { name: "Ver ranking" })).toBeVisible();
    await expect(guest.getByRole("button", { name: "Ver ranking" })).toBeVisible();
    await page.getByRole("button", { name: "Ver ranking" }).click();
    await guest.getByRole("button", { name: "Ver ranking" }).click();

    for (const p of [page, guest]) {
      await expect(p.getByRole("heading", { name: "Ranking" })).toBeVisible();
      await expect(p.getByText("Último", { exact: true })).toBeVisible({ timeout: 10_000 });
      await expect(p.getByText(/Recargo 10%/)).toBeVisible();
    }

    // Recargar confirma que la ronda y los puntajes persisten en la base de datos.
    await page.reload();
    await expect(page.getByRole("heading", { name: "Ranking" })).toBeVisible();
    await expect(page.getByText("Pablo", { exact: true })).toBeVisible();
    await expect(page.getByText("Último", { exact: true })).toBeVisible();

    // Ronda 2: Latido grupal (cooperativo) + Tabla general acumulada.
    await page.getByRole("button", { name: "Otra ronda" }).click();
    await pickGame(page, ["Latido grupal"]);
    // El listo de la ronda anterior no vale para la siguiente.
    await expect(page.getByRole("button", { name: /Esperando a Pablo/ })).toBeDisabled();
    await guest.getByRole("button", { name: "Otra ronda" }).click();
    await guest.getByRole("button", { name: "Estoy listo" }).click();
    await page.getByRole("button", { name: "Iniciar Latido grupal" }).click();

    await expect(page.locator(".game")).toBeVisible({ timeout: 10_000 });
    await expect(guest.locator(".game")).toBeVisible({ timeout: 10_000 });

    await page.locator(".game").click();
    await guest.locator(".game").click();
    await expect(page.locator(".game.go")).toBeVisible({ timeout: 5_000 });
    await expect(guest.locator(".game.go")).toBeVisible({ timeout: 5_000 });

    for (let i = 0; i < 8; i++) {
      await page.locator(".game.go").click();
      await guest.locator(".game.go").click();
      await page.waitForTimeout(100);
    }

    await expect(page.getByRole("button", { name: "Ver resultado del grupo" })).toBeVisible({ timeout: 10_000 });
    await expect(guest.getByRole("button", { name: "Ver resultado del grupo" })).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: "Ver resultado del grupo" }).click();

    await expect(page.getByText(/Sincronía del grupo/)).toBeVisible({ timeout: 10_000 });
    await page.getByRole("tab", { name: "Tabla general (2)" }).click();
    const tableList = page.getByRole("list", { name: "Tabla general del grupo" });
    await expect(tableList).toContainText("Tú");
    await expect(tableList).toContainText("Pablo");
    await expect(tableList).toContainText("2 rondas");
    await expect(page.getByText("Historial de rondas")).toBeVisible();

    await guest.getByRole("button", { name: "Ver resultado del grupo" }).click();
    await guest.getByRole("button", { name: "Ver el resumen final" }).click();
    await openTab(guest, "Juegos");
    await guest.getByRole("button", { name: "Ranking (2)" }).click();
    const guestPayout = guest.getByRole("region", { name: "Resultado del recargo" });
    await expect(guestPayout).toContainText("Ronda 1 · Pulso");
    await expect(guestPayout).toContainText("Pablo (tú)");
    await expect(guestPayout).toContainText("+$200");
    await guest.getByRole("tab", { name: "Tabla general (2)" }).click();
    await expect(guestPayout).toContainText("+$200");
    const guestTableList = guest.getByRole("list", { name: "Tabla general del grupo" });
    await expect(guestTableList).toContainText("Cata");
    await expect(guestTableList).toContainText("Tú");
    await expect(guestTableList).toContainText("2 rondas");
    await guest.getByRole("button", { name: /Ronda 1 · Pulso/ }).click();
    const lastPlace = guest.getByRole("listitem").filter({ hasText: "Último" });
    await expect(lastPlace).toContainText("Tú");
    await expect(guest.getByRole("button", { name: /Iniciar|Elegir juego/ })).toHaveCount(0);

    // Otra ronda pasa de nuevo por la sala.
    await guest.getByRole("button", { name: "Otra ronda" }).click();
    await guest.getByRole("button", { name: "Estoy listo" }).click();
    await page.getByRole("button", { name: "Otra ronda" }).click();
    await page.getByRole("button", { name: "Iniciar Latido grupal" }).click();
    await expect(guest.locator(".game")).toBeVisible({ timeout: 10_000 });

    const lateGuestContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    try {
      const lateGuest = await lateGuestContext.newPage();
      await lateGuest.goto(inviteLink);
      await lateGuest.getByLabel("Tu nombre").fill("Vale");
      await Promise.all([
        lateGuest.waitForResponse((res) => res.url().includes("/api/data/game_scores") && res.request().method() === "GET"),
        lateGuest.getByRole("button", { name: "Entrar", exact: true }).click(),
      ]);
      await openTab(lateGuest, "Juegos");
      await lateGuest.getByRole("button", { name: "Ranking (3)" }).click();
      const lateGuestPayout = lateGuest.getByRole("region", { name: "Resultado del recargo" });
      await expect(lateGuestPayout).toContainText("Ronda 1 · Pulso");
      await expect(lateGuestPayout).toContainText("Pablo");
      await expect(lateGuestPayout).toContainText("+$200");
      await lateGuest.getByRole("tab", { name: "Tabla general (3)" }).click();
      await lateGuest.getByRole("button", { name: /Ronda 1 · Pulso/ }).click();
      await expect(lateGuest.getByRole("listitem").filter({ hasText: "Último" })).toContainText("Pablo");
    } finally {
      await lateGuestContext.close();
    }
  } finally {
    await guestContext.close();
  }
});

async function pickGame(page: Page, game: string) {
  await page.getByRole("button", { name: "Cambiar", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Elige el juego" });
  const radio = sheet.getByRole("radio", { name: new RegExp(`^${game}`) });
  await radio.focus();
  await page.keyboard.press("Space");
  await expect(radio).toBeChecked();
  await sheet.getByRole("button", { name: "Elegir dificultad", exact: true }).click();
  await page.getByRole("dialog", { name: "Elige la dificultad" }).getByRole("button", { name: "Listo", exact: true }).click();
}

async function pickRecargo(page: Page, pct: number) {
  await page.getByRole("button", { name: /^Recargo/ }).click();
  const sheet = page.getByRole("dialog", { name: "Recargo al último" });
  await sheet.getByRole("radio", { name: /^Porcentaje/ }).check({ force: true });
  await sheet.getByRole("button", { name: `${pct}%`, exact: true }).click();
  await sheet.getByRole("button", { name: "Listo", exact: true }).click();
  await expect(page.getByRole("button", { name: `Recargo ${pct}% al último` })).toBeVisible();
}

async function joinAs(page: Page, baseURL: string | undefined, code: string | null, name: string) {
  await page.goto(`${baseURL}/m/${code}`);
  await page.getByLabel("Tu nombre").fill(name);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
}

test("a round only takes scores from who was at the table when it started, and it starts only once everyone is ready in the lobby", async ({ page, browser, baseURL }) => {
  await createBill(page);
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await page.getByLabel("Nombre de la salida").fill("Ronda justa");
  await fillItem(page, "Pizza", "6000");
  await page.getByRole("button", { name: "Agregar un ítem que falta" }).click();
  await fillItem(page, "Jugo", "2000");
  await page.getByRole("button", { name: "Agregar un ítem que falta" }).click();
  await fillItem(page, "Postre", "2000");
  await page.getByLabel("Total impreso en la boleta").fill("10000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  const code = await page.locator(".qr-code").textContent();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await expect(page.getByRole("heading", { name: "Elige tus gastos" })).toBeVisible();
  const salida = page.url();
  const billId = salida.split("/").at(-1);

  async function apiAs(p: Page) {
    const [req] = await Promise.all([
      p.waitForRequest((r) => r.url().includes("/api/data/game_scores")),
      p.goto(`${salida}/minijuegos`),
    ]);
    const { cookie } = await req.allHeaders();
    const origin = new URL(req.url()).origin;
    const headers = { cookie, origin };
    return {
      rpc: (name: string, data: object) => p.request.post(new URL(`/api/data/rpc/${name}`, req.url()).href, { data, headers }),
      get: async (path: string) => (await p.request.get(new URL(`/api/data/${path}`, req.url()).href, { headers })).json(),
    };
  }

  const contexts = await Promise.all([1, 2, 3].map(() => browser.newContext()));
  try {
    const [pablo, iris, vale] = await Promise.all(contexts.map((c) => c.newPage()));
    await joinAs(pablo, baseURL, code, "Pablo");
    await joinAs(iris, baseURL, code, "Iris");
    await openReceipt(page);
    await openReceipt(pablo);
    await openReceipt(iris);
    await item(page, "Pizza").getByRole("button", { name: "Es mío" }).click();
    await item(pablo, "Jugo").getByRole("button", { name: "Es mío" }).click();
    await item(iris, "Postre").getByRole("button", { name: "Es mío" }).click();

    // Pablo confirma en la sala e Iris sigue en la cuenta: estar conectada no basta para partir.
    await openTab(pablo, "Juegos");
    await pablo.getByRole("button", { name: "Estoy listo" }).click();
    await openTab(page, "Juegos");
    await expect(page.getByText("2 de 3 listos")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("button", { name: /Esperando a Iris \(2\/3\)/ })).toBeDisabled();
    await expect(page.getByRole("listitem").filter({ hasText: "Iris" })).toContainText("Conectado, falta que confirme");
    await openTab(iris, "Juegos");
    await iris.getByRole("button", { name: "Estoy listo" }).click();
    await expect(page.getByText("Todos listos", { exact: true })).toBeVisible({ timeout: 10_000 });

    await pickRecargo(page, 10);
    await page.getByRole("button", { name: "Iniciar Reflejos" }).click();
    await expect(page.locator(".game")).toBeVisible({ timeout: 10_000 });
    await expect(pablo.locator(".game")).toBeVisible({ timeout: 10_000 });
    await expect(iris.locator(".game")).toBeVisible({ timeout: 10_000 });

    // En el ranking no hay botón para jugar una ronda; la ronda sigue accesible desde su dirección.
    await pablo.goto(`${salida}/minijuegos`);
    await expect(pablo.getByRole("button", { name: /^Jugar/ })).toHaveCount(0);
    await pablo.goto(`${salida}/reflejos`);
    await expect(pablo.locator(".game")).toBeVisible();

    const [host, pabloApi, irisApi] = await Promise.all([apiAs(page), apiAs(pablo), apiAs(iris)]);
    const [first] = await host.get(`game_rounds?select=id&bill_id=eq.${billId}`);
    expect((await host.rpc("submit_game_score", { p_round_id: first.id, p_score_ms: 200 })).ok()).toBe(true);
    expect((await pabloApi.rpc("submit_game_score", { p_round_id: first.id, p_score_ms: 300 })).ok()).toBe(true);
    expect((await irisApi.rpc("submit_game_score", { p_round_id: first.id, p_score_ms: 400 })).ok()).toBe(true);

    const payout = pablo.getByRole("region", { name: "Resultado del recargo" });
    await pablo.reload();
    await expect(payout).toContainText("Iris");
    const before = await payout.innerText();

    // Vale llega con la ronda terminada: no la puede jugar ni por la pantalla ni pidiéndoselo al servidor.
    await joinAs(vale, baseURL, code, "Vale");
    await expect(vale.getByRole("heading", { name: "Elige tus gastos" })).toBeVisible();
    await vale.goto(`${salida}/reflejos`);
    await expect(vale.getByRole("heading", { name: "Esta ronda ya partió" })).toBeVisible();
    await expect(vale.locator(".game")).toHaveCount(0);
    const valeApi = await apiAs(vale);
    await expect(vale.getByRole("button", { name: /^Jugar/ })).toHaveCount(0);
    const late = await valeApi.rpc("submit_game_score", { p_round_id: first.id, p_score_ms: 2900 });
    expect(late.ok()).toBe(false);
    expect(await late.text()).toContain("joined after round");
    expect(await host.get(`game_scores?select=user_id&round_id=eq.${first.id}`)).toHaveLength(3);
    await pablo.reload();
    await expect.poll(() => payout.innerText()).toBe(before);

    // La ronda siguiente sí cuenta a Vale, y la anterior ya no recibe puntajes de nadie.
    const second = await (await host.rpc("create_game_round", { p_bill_id: billId, p_game: "reflejos", p_castigo_kind: "recargo", p_castigo_pct: 10 })).json();
    await expect(vale.locator(".game")).toBeVisible({ timeout: 10_000 });
    expect((await valeApi.rpc("submit_game_score", { p_round_id: second.id, p_score_ms: 250 })).ok()).toBe(true);
    const stale = await valeApi.rpc("submit_game_score", { p_round_id: first.id, p_score_ms: 2900 });
    expect(await stale.text()).toContain("joined after round");
    const repeat = await (await irisApi.rpc("submit_game_score", { p_round_id: first.id, p_score_ms: 150 })).json();
    expect(repeat.score_ms).toBe(400);
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
  }
});

function yourPart(page: Page) {
  // En Boletas es una sección; en Resumen, la fila propia de la lista de integrantes.
  return page.locator('section[aria-label="Tu parte"], [role="group"][aria-label="Tu parte"]');
}

test("an equal split needs only the total, follows new members and can be closed without claims", async ({ page, browser, baseURL }) => {
  await createBill(page);
  await page.getByRole("link", { name: "Partes iguales, solo con el total" }).click();
  await expect(page.getByRole("heading", { name: "Partes iguales" })).toBeVisible();
  const save = page.getByRole("button", { name: "Todo bien, crear la salida" });
  await expect(save).toBeDisabled();
  await page.getByLabel("Nombre de la salida").fill("Asado");
  await page.getByLabel("Total de la boleta").fill("30000");
  await save.click();
  const code = await page.locator(".qr-code").textContent();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await expect(yourPart(page)).toContainText("$30.000");

  const guestContext = await browser.newContext();
  try {
    const guest = await guestContext.newPage();
    await joinAs(guest, baseURL, code, "Pablo");
    await expect(yourPart(guest)).toContainText("$15.000");
    await expect(yourPart(page)).toContainText("$15.000");
    await expect(guest.getByRole("button", { name: "Es mío" })).toHaveCount(0);

    await closeTable(page);
    await expect(page.getByRole("heading", { name: "Salida cerrada" })).toBeVisible();
    await page.getByRole("link", { name: "Mis salidas" }).click();
    await expect(page.getByText("Pagaste $15.000")).toBeVisible();
  } finally {
    await guestContext.close();
  }
});

test("one table adds up several receipts into a single amount per person", async ({ page, browser, baseURL }) => {
  await createBill(page);
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await page.getByLabel("Nombre de la salida").fill("Pizzería");
  await fillItem(page, "Pizza", "10000");
  await page.getByLabel("Total impreso en la boleta").fill("10000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  const code = await page.locator(".qr-code").textContent();
  await page.getByRole("button", { name: "Ir a la salida" }).click();

  const guestContext = await browser.newContext();
  try {
    const guest = await guestContext.newPage();
    await joinAs(guest, baseURL, code, "Pablo");
    await openReceipt(guest);
    await item(guest, "Pizza").getByRole("button", { name: "Es mío" }).click();
    await expect(yourPart(guest)).toContainText("$10.000");
    await openTab(guest, "Boletas");

    await page.getByRole("button", { name: "Agregar otra boleta" }).click();
    await page.getByRole("link", { name: "Partes iguales, solo con el total" }).click();
    await page.getByLabel("Nombre de la boleta").fill("Bebidas");
    await page.getByLabel("Total de la boleta").fill("6000");
    await page.getByRole("button", { name: "Agregar a la salida" }).click();

    await expect(page.getByRole("region", { name: "Bebidas" })).toBeVisible();
    await expect(page.getByText(`Código ${code}`)).toBeVisible();
    await expect(yourPart(guest)).toContainText("$13.000");
    await expect(yourPart(page)).toContainText("$3.000");
    await expect(guest.getByRole("button", { name: "Agregar otra boleta" })).toHaveCount(0);
    await openTab(guest, "Resumen");
    await expect(guest.getByRole("group", { name: "Transferencias" })).toContainText("Debes transferir $13.000 a Cata");
    await openTab(guest, "Boletas");

    // Editar una boleta no toca la otra ni sus reclamos.
    await page.getByRole("link", { name: "Ver boleta Bebidas" }).click();
    await page.getByRole("link", { name: "Editar boleta Bebidas" }).click();
    await page.getByLabel("Total de la boleta").fill("8000");
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(yourPart(guest)).toContainText("$14.000");

    await page.getByRole("link", { name: "Ver boleta Bebidas" }).click();
    await page.getByRole("button", { name: "Quitar boleta Bebidas" }).click();
    await page.getByRole("dialog").getByRole("button", { name: /^Sí, / }).click();
    await expect(page.getByRole("region", { name: "Bebidas" })).toHaveCount(0);
    await expect(yourPart(guest)).toContainText("$10.000");

    await page.getByRole("button", { name: "Agregar otra boleta" }).click();
    await page.getByRole("link", { name: "Partes iguales, solo con el total" }).click();
    await page.getByLabel("Nombre de la boleta").fill("Helados");
    await page.getByLabel("Total de la boleta").fill("4000");
    await page.getByRole("button", { name: "Agregar a la salida" }).click();
    await closeTable(page);
    await expect(guest.getByRole("heading", { name: "Salida cerrada" })).toBeVisible();
    await guest.goto(`${baseURL}/salidas`);
    await expect(guest.getByText("Pagaste $12.000")).toBeVisible();
    await expect(guest.getByText("Pizzería")).toBeVisible();
  } finally {
    await guestContext.close();
  }
});

test("each receipt shows who paid it and the table settles between several payers", async ({ page, browser, baseURL, request }) => {
  await createBill(page);
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await page.getByLabel("Nombre de la salida").fill("Pizzería");
  await fillItem(page, "Pizza", "10000");
  await page.getByLabel("Total impreso en la boleta").fill("10000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  const code = await page.locator(".qr-code").textContent();
  await page.getByRole("button", { name: "Ir a la salida" }).click();

  const guestContext = await browser.newContext();
  try {
    const guest = await guestContext.newPage();
    const joined = guest.waitForRequest("**/api/data/rpc/join_bill");
    await joinAs(guest, baseURL, code, "Pablo");
    await expect(guest.getByRole("region", { name: "Pizzería" })).toContainText("Pagó Cata");

    await page.getByRole("button", { name: "Agregar otra boleta" }).click();
    await page.getByRole("link", { name: "Partes iguales, solo con el total" }).click();
    await page.getByLabel("Nombre de la boleta").fill("Bebidas");
    await page.getByLabel("Total de la boleta").fill("6000");
    await page.getByRole("button", { name: "Agregar a la salida" }).click();

    // La salida lista las boletas; los ítems están dentro de cada una.
    await expect(page.getByRole("region", { name: "Pizzería" })).toContainText("1 sin asignar");
    await expect(item(page, "Pizza")).toHaveCount(0);
    const payer = page.getByRole("combobox", { name: "Quién pagó Bebidas" });
    const saved = page.waitForRequest("**/api/data/rpc/set_receipt_payer");
    await payer.selectOption({ label: "Pablo" });
    await expect(guest.getByRole("region", { name: "Bebidas" })).toContainText("Pagó Tú");
    await expect(guest.getByRole("region", { name: "Pizzería" })).toContainText("Pagó Cata");
    await expect(guest.getByRole("combobox")).toHaveCount(0);
    await openTab(page, "Resumen");
    await expect(page.getByText("Verás las transferencias cuando todo esté asignado.")).toBeVisible();
    await openTab(page, "Boletas");

    // Solo el anfitrión elige quién pagó, y solo entre los miembros.
    const setPayer = await saved;
    const { p_receipt_id } = setPayer.postDataJSON();
    const outsider = { p_receipt_id, p_user_id: crypto.randomUUID() };
    for (const [req, message] of [[await joined, "not host"], [setPayer, "not member"]] as const) {
      const { cookie, origin } = await req.allHeaders();
      const res = await request.post(setPayer.url(), { headers: { cookie, origin }, data: outsider });
      expect(await res.json()).toMatchObject({ message });
    }

    await guest.getByRole("link", { name: "Ver boleta Pizzería" }).click();
    await item(guest, "Pizza").getByRole("button", { name: "Es mío" }).click();
    await expect(yourPart(guest)).toContainText("$13.000");
    await guest.getByRole("link", { name: "Volver a todas las boletas" }).click();
    await expect(guest.getByRole("region", { name: "Bebidas" })).toBeVisible();

    for (const name of ["Pizzería", "Bebidas"]) {
      const ten = page.getByRole("group", { name: `Propina de ${name}` }).getByRole("button", { name: "10%" });
      await ten.click();
      await expect(ten).toHaveAttribute("aria-pressed", "true");
      await expect(ten).toBeEnabled();
    }
    // Pablo consumió 13.000 y pagó 6.000; con propina de 10% debe transferir 7.700 a Cata.
    await openTab(page, "Resumen");
    await openTab(guest, "Resumen");
    await expect(page.getByRole("group", { name: "Transferencias" })).toContainText("Pablo te debe transferir $7.700");
    await expect(guest.getByRole("group", { name: "Transferencias" })).toContainText("Debes transferir $7.700 a Cata");

    await closeTable(page);
    await openTab(page, "Boletas");
    await expect(guest.getByRole("heading", { name: "Salida cerrada" })).toBeVisible();
    await expect(guest.getByRole("group", { name: "Transferencias" })).toContainText("Debes transferir $7.700 a Cata");
    await expect(page.getByRole("region", { name: "Bebidas" })).toContainText("Pagó Pablo");
    await expect(page.getByRole("combobox")).toHaveCount(0);
  } finally {
    await guestContext.close();
  }
});

test("each receipt keeps its own tip, inferred or edited, and closing shows the breakdown", async ({ page, browser, baseURL }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await createBill(page);
  // La lectura deduce 10% en la primera boleta.
  await page.route("**/api/data/rpc/replace_receipt", async (route) => {
    const body = route.request().postDataJSON();
    if (body.p_receipt.status === "review") body.p_receipt.tip_pct = 10;
    await route.continue({ postData: JSON.stringify(body) });
  });
  await page.getByRole("button", { name: /Boleta de prueba/ }).click();
  await expect(page.getByText("+ propina sugerida 10%: $1.000")).toBeVisible();
  await page.getByRole("button", { name: /^Partes iguales/ }).click();
  const code = await page.locator(".qr-code").textContent();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await expect(yourPart(page)).toContainText("$11.000");
  await expect(yourPart(page)).toContainText("Consumo $10.000 + propina $1.000");

  // Una boleta anotada a mano parte sin propina.
  await page.getByRole("button", { name: "Agregar otra boleta" }).click();
  await page.getByRole("link", { name: "Partes iguales, solo con el total" }).click();
  await page.getByLabel("Nombre de la boleta").fill("Súper");
  await page.getByLabel("Total de la boleta").fill("6000");
  const reviewTip = page.getByRole("group", { name: "Propina de la boleta" });
  await expect(reviewTip.getByRole("button", { name: "0%", exact: true })).toHaveAttribute("aria-pressed", "true");
  await reviewTip.getByRole("button", { name: "Otra" }).click();
  await reviewTip.getByRole("textbox").fill("15");
  await expect(page.getByText("Propina $900 · Total con propina $6.900")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("tip-review.png"), fullPage: true });
  await page.getByRole("button", { name: "Agregar a la salida" }).click();
  await expect(yourPart(page)).toContainText("$17.900");

  const guestContext = await browser.newContext();
  try {
    const guest = await guestContext.newPage();
    const joined = guest.waitForRequest("**/api/data/rpc/join_bill");
    await joinAs(guest, baseURL, code, "Pablo");
    await expect(yourPart(guest)).toContainText("$8.950");
    await expect(guest.getByRole("group", { name: /^Propina de/ })).toHaveCount(0);

    // Se corrige desde la salida y los demás lo ven al instante. Solo el anfitrión puede.
    const tip = page.getByRole("group", { name: "Propina de Súper" });
    const saved = page.waitForRequest("**/api/data/rpc/set_receipt_tip");
    await tip.getByRole("button", { name: "0%", exact: true }).click();
    await expect(yourPart(guest)).toContainText("$8.500");
    const { cookie, origin } = await (await joined).allHeaders();
    const denied = await guest.request.post((await saved).url(), {
      headers: { cookie, origin }, data: { ...(await saved).postDataJSON(), p_tip_pct: 50 },
    });
    expect(await denied.json()).toMatchObject({ message: "not host" });
    await tip.getByRole("button", { name: "Otra" }).click();
    await tip.getByRole("textbox").fill("5");
    await tip.getByRole("button", { name: "Guardar" }).click();
    await expect(yourPart(guest)).toContainText("$8.650");
    await page.screenshot({ path: testInfo.outputPath("tip-table.png"), fullPage: true });
    await tip.getByRole("button", { name: "0%", exact: true }).click();
    await expect(yourPart(guest)).toContainText("$8.500");

    await openTab(page, "Resumen");
    const total = page.getByRole("region", { name: "Total de la salida" });
    await expect(total).toContainText("$17.000");
    await expect(total).toContainText("2 boletas · 2 personas");
    await expect(total).toContainText("Propina $1.000");
    // Los integrantes aparecen en una sola lista (sin fichas duplicadas), con Tú primero.
    await expect(page.locator(".members-strip")).toHaveCount(0);
    const owes = page.getByRole("region", { name: "Cada uno debe" });
    await expect(owes.locator(".debe-row")).toHaveCount(2);
    await expect(owes.locator(".debe-row").first()).toContainText("Cata");
    await expect(owes.locator(".debe-row").first()).toContainText("Tú");
    await expect(owes.locator(".debe-row").nth(1)).toContainText("Pablo");
    await expect(page.getByRole("group", { name: "Transferencias" }).getByText("Pablo te debe transferir $8.500", { exact: true })).toBeVisible();
    // Cerrar va al final, después de los integrantes y las transferencias.
    await expect(page.locator("main > section").last()).toContainText("Cerrar salida");
    await page.screenshot({ path: testInfo.outputPath("summary-open.png"), fullPage: true });
    await page.getByRole("button", { name: "Cerrar salida" }).click();
    const breakdown = page.getByRole("dialog").getByLabel("Desglose de la salida");
    await expect(breakdown).toContainText("Propina 10%$1.000");
    await expect(breakdown).toContainText("Súper$6.000Sin propina$0");
    await expect(breakdown).toContainText("Total a pagar$17.000");
    await page.screenshot({ path: testInfo.outputPath("tip-close.png") });
    await page.getByRole("dialog").getByRole("button", { name: /^Sí, / }).click();
    const paid = page.getByRole("region", { name: "Cada uno paga" }).filter({ visible: true });
    await expect(paid.getByText("Incluye $500 de propina").first()).toBeVisible();
    // La parte propia va abierta; la de los demás se abre al tocarla.
    await expect(yourPart(page).getByText("Consumo $8.000 + propina $500")).toBeVisible();
    await expect(paid.getByText("Consumo $8.000 + propina $500").filter({ visible: true })).toHaveCount(1);
    await paid.getByText("Pablo", { exact: true }).click();
    await expect(paid.getByText("Consumo $8.000 + propina $500").filter({ visible: true })).toHaveCount(2);
    await page.screenshot({ path: testInfo.outputPath("summary-closed.png"), fullPage: true });
    await openTab(page, "Boletas");
    await expect(page.getByRole("region", { name: "Súper" })).toContainText("sin propina");
    await page.screenshot({ path: testInfo.outputPath("tip-closed.png"), fullPage: true });
  } finally {
    await guestContext.close();
  }
});

test("an unfinished extra receipt stays out of the total and blocks closing until it is removed", async ({ page }) => {
  await createBill(page);
  await page.getByRole("link", { name: "Partes iguales, solo con el total" }).click();
  await page.getByLabel("Total de la boleta").fill("5000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await page.getByRole("button", { name: "Agregar otra boleta" }).click();
  await page.getByRole("button", { name: /Boleta de prueba/ }).click();
  await expect(page.getByRole("heading", { name: "¿Cómo la dividen?" })).toBeVisible();
  await page.evaluate(() => {
    history.pushState(null, "", location.pathname.replace(/\/division.*/, ""));
    window.dispatchEvent(new PopStateEvent("popstate"));
  });

  const pending = page.getByRole("region", { name: /sin terminar/ });
  await expect(pending).toBeVisible();
  await expect(yourPart(page)).toContainText("$5.000");
  await openTab(page, "Resumen");
  await expect(page.getByRole("region", { name: "Cerrar salida" })).toContainText("Falta terminar 1 boleta");
  await expect(page.getByRole("button", { name: "Cerrar salida" })).toHaveCount(0);
  await page.getByRole("link", { name: "Ir a Boletas" }).click();
  await pending.getByRole("button", { name: /Quitar boleta/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Sí, / }).click();
  await expect(pending).toHaveCount(0);
  await closeTable(page);
  await expect(page.getByRole("heading", { name: "Salida cerrada" })).toBeVisible();
});

test("after a scan, an equal split goes straight to the QR, or to the table for an extra receipt", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await createBill(page);
  await page.getByRole("button", { name: /Boleta de prueba/ }).click();
  await expect(page.getByRole("heading", { name: "¿Cómo la dividen?" })).toBeVisible();
  await expect(page.getByText("$10.000")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("split-choice.png") });
  await page.getByRole("button", { name: /^Partes iguales/ }).click();
  await expect(page.getByRole("img", { name: "Código QR para entrar a Café La Esquina" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("split-choice-qr.png") });

  // Se puede volver y cambiar a por ítem sin perder lo leído.
  await page.getByRole("link", { name: "Volver a revisar la boleta" }).click();
  await expect(page.getByLabel("Total de la boleta")).toHaveValue("10000");
  await page.getByRole("link", { name: "Volver a elegir cómo dividir" }).click();
  await page.getByRole("button", { name: /^Por ítem/ }).click();
  await expect(page.getByRole("button", { name: "Editar Cappuccino" })).toBeVisible();
  await expect(page.getByText("Cuadra con la boleta")).toBeVisible();
  await expect(page.getByRole("group", { name: "Cómo se divide" })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("split-choice-items.png") });
  await page.getByRole("link", { name: "Volver a elegir cómo dividir" }).click();
  await page.getByRole("button", { name: /^Partes iguales/ }).click();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await expect(yourPart(page)).toContainText("$10.000");

  await page.getByRole("button", { name: "Agregar otra boleta" }).click();
  await page.getByRole("button", { name: /Boleta de prueba/ }).click();
  await expect(page.getByText("Otra boleta", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Partes iguales/ }).click();
  await expect(yourPart(page)).toContainText("$26.000");
  await page.screenshot({ path: testInfo.outputPath("split-choice-extra.png") });
});

test("an equal split that would drop a claimed item explains it in Spanish", async ({ page }) => {
  await createBill(page);
  await page.getByRole("button", { name: /Boleta de prueba/ }).click();
  await page.getByRole("button", { name: /^Por ítem/ }).click();
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await openReceipt(page);
  await page.getByRole("button", { name: "Tomar 1 de Cappuccino" }).click();
  await expect(yourPart(page)).toContainText("$2.500");

  // Otro dispositivo agregó el ítem reclamado y esta pantalla aún no lo ve: la base responde PT409.
  await page.route("**/api/data/rpc/replace_receipt", async (route) => {
    const body = route.request().postDataJSON();
    body.p_items = body.p_items.slice(1);
    await route.continue({ postData: JSON.stringify(body) });
  });
  await page.goto(page.url().replace(/(\/b\/[^/]+).*/, "$1/division"));
  await page.getByRole("button", { name: /^Partes iguales/ }).click();
  await expect(page.locator(".error")).toHaveText("Alguien ya eligió ítems de esta boleta. Revísala y vuelve a intentar.");
  await expect(page.getByText("receipt claims require confirmation")).toHaveCount(0);

  await page.unroute("**/api/data/rpc/replace_receipt");
  await page.getByRole("button", { name: /^Partes iguales/ }).click();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await expect(yourPart(page)).toContainText("$10.000");
});

test("a scan without a readable total asks for it before splitting equally", async ({ page }) => {
  await createBill(page);
  await page.route("**/api/data/rpc/replace_receipt", async (route) => {
    const body = route.request().postDataJSON();
    if (body.p_receipt.status === "review") Object.assign(body.p_receipt, { total: null, parse_ok: false });
    await route.continue({ postData: JSON.stringify(body) });
  });
  await page.getByRole("button", { name: /Boleta de prueba/ }).click();
  await expect(page.getByText("No pudimos leer el total.")).toBeVisible();
  await page.getByRole("button", { name: /^Partes iguales/ }).click();
  await page.getByLabel("Total de la boleta").fill("9000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await expect(yourPart(page)).toContainText("$9.000");
});

test("only the host can write receipts", async ({ page, browser, baseURL, request }) => {
  const created = page.waitForResponse("**/api/data/rpc/create_bill");
  await createBill(page);
  const { id } = await (await created).json();
  await page.getByRole("link", { name: "Partes iguales, solo con el total" }).click();
  await page.getByLabel("Total de la boleta").fill("5000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  const code = await page.locator(".qr-code").textContent();

  const guestContext = await browser.newContext();
  try {
    const guest = await guestContext.newPage();
    const joined = guest.waitForRequest("**/api/data/rpc/join_bill");
    await joinAs(guest, baseURL, code, "Pablo");
    const { cookie, origin } = await (await joined).allHeaders();
    const headers = { cookie, origin };
    const rest = (await joined).url().replace("/rpc/join_bill", "");
    const [receipt] = await (await request.get(`${rest}/receipts?bill_id=eq.${id}`, { headers })).json();
    expect(receipt.total).toBe(5000);

    for (const [rpc, data] of [
      ["replace_receipt", { p_bill_id: id, p_items: [], p_receipt: { status: "open", discount_total: 0, total: 1 } }],
      ["delete_receipt", { p_receipt_id: receipt.id }],
    ] as const) {
      const res = await request.post(`${rest}/rpc/${rpc}`, { headers, data });
      expect(await res.json()).toMatchObject({ message: "not host" });
    }
    const patched = await request.patch(`${rest}/receipts?id=eq.${receipt.id}`, { headers, data: { total: 1 } });
    expect(patched.ok()).toBe(false);
  } finally {
    await guestContext.close();
  }
});

test("the outings loader shows a screen skeleton instead of the spinning logo", async ({ page }) => {
  await createBill(page);
  await page.goto("/como-funciona");
  await expect(page.getByRole("link", { name: "Ver mis salidas" })).toBeVisible();
  const release = Promise.withResolvers<void>();
  await page.route("**/api/data/bill_members?*", async (route) => {
    await release.promise;
    await route.continue();
  });
  await page.getByRole("link", { name: "Ver mis salidas" }).click();
  await expect(page.locator(".logo-loader")).toHaveCount(0);
  await expect(page.locator(".screen-skeleton")).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Cargando tus salidas…");
  release.resolve();
  await expect(page.locator(".screen-skeleton")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Mis salidas" })).toBeVisible();
});

test("moving between the screens of a table never shows a loading state", async ({ page }) => {
  await createBill(page);
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { loaders: string[] }).loaders = seen;
    new MutationObserver(() => {
      const loader = document.querySelector(".logo-loader");
      if (loader) seen.push(`${location.pathname} ${loader.textContent}`);
    }).observe(document.body, { childList: true, subtree: true });
  });
  // Con la red lenta, una pantalla que espera sus datos se notaría.
  await page.route("**/api/data/**", async (route) => {
    await new Promise((done) => setTimeout(done, 300));
    await route.continue();
  });
  await page.waitForTimeout(1000);

  await page.getByRole("link", { name: "Partes iguales, solo con el total" }).click();
  await page.getByLabel("Total de la boleta").fill("9000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await openReceipt(page);
  await page.getByRole("link", { name: /Editar boleta/ }).click();
  await expect(page.getByLabel("Total de la boleta")).toHaveValue("9000");
  await page.getByLabel("Total de la boleta").fill("12000");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(yourPart(page)).toContainText("$12.000");
  await openTab(page, "Juegos");
  await expect(page.getByRole("button", { name: "Iniciar Reflejos" })).toBeVisible();
  await page.evaluate(() => {
    history.pushState(null, "", location.pathname.replace("ronda", "ranking"));
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(page.getByRole("heading", { name: "Ranking" })).toBeVisible();
  await page.goBack();
  await page.goBack();
  await expect(yourPart(page)).toContainText("$12.000");
  expect(await page.evaluate(() => (window as unknown as { loaders: string[] }).loaders)).toEqual([]);
});
