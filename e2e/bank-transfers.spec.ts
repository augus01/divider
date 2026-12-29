import { expect as baseExpect, test, type Page } from "@playwright/test";

// Los cambios de los demás llegan con la consulta de cada 5 s.
const expect = baseExpect.configure({ timeout: 12_000 });

const nav = (page: Page, name: "Boletas" | "Resumen") =>
  page.getByRole("navigation", { name: "Navegación de la salida" }).getByRole("link", { name }).click();
const transfers = (page: Page) => page.getByRole("group", { name: "Transferencias" });
const line = (page: Page, name: string | RegExp) => transfers(page).getByRole("group", { name });

async function join(page: Page, code: string, name: string) {
  await page.goto(`/#/m/${code}`);
  await page.getByLabel("Tu nombre").fill(name);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("region", { name: "Pizzería" })).toBeVisible();
}

test("the payer leaves bank details once, friends copy them and the payer sees who is missing", async ({ page, browser, baseURL, request }, testInfo) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await page.getByRole("button", { name: "Nueva salida" }).click();
  await page.getByLabel("Tu nombre").fill("Cata");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("link", { name: "Partes iguales, solo con el total" }).click();
  await page.getByLabel("Nombre de la salida").fill("Pizzería");
  await page.getByLabel("Total de la boleta").fill("37200");
  await page.getByRole("button", { name: /crear la salida/ }).click();
  const code = await page.locator(".qr-code").textContent() ?? "";
  await page.getByRole("button", { name: "Ir a la cuenta" }).click();

  const contexts = await Promise.all(["Pedro", "Ana"].map(() => browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, permissions: ["clipboard-read", "clipboard-write"] })));
  try {
    const [pedro, ana] = await Promise.all(contexts.map((c) => c.newPage()));
    await join(pedro, code, "Pedro");
    await join(ana, code, "Ana");

    // Solo se los pide a quien pagó: al cambiar el pagador, cambia a quién se los pide.
    const card = (p: Page) => p.getByRole("region", { name: "Tus datos de transferencia" });
    await expect(card(page)).toBeVisible();
    await page.getByRole("combobox", { name: "Quién pagó Pizzería" }).selectOption({ label: "Pedro" });
    await expect(card(pedro)).toBeVisible();
    await expect(card(page)).toHaveCount(0);
    await expect(card(ana)).toHaveCount(0);
    await pedro.screenshot({ path: testInfo.outputPath("payer-prompt.png") });

    await card(pedro).getByRole("button", { name: "Agregar datos" }).click();
    const form = pedro.getByRole("dialog");
    const rut = form.getByLabel("RUT (opcional)", { exact: true });
    await rut.fill("12.345.678-9");
    await form.getByRole("button", { name: "Guardar datos" }).click();
    await expect(form.getByText("Revisa el RUT: no es válido.")).toBeVisible();
    await expect(form.getByLabel("Nombre del titular")).toBeFocused();
    await form.getByLabel("Nombre del titular").fill("Pedro Soto");
    await rut.fill("123456785");
    await rut.press("Tab");
    await form.getByLabel("Banco").selectOption("Banco de Chile");
    await form.getByLabel("Tipo de cuenta").selectOption("Cuenta corriente");
    await expect(rut).toHaveValue("12.345.678-5");
    await form.getByLabel("Número de cuenta").fill("00-123-4567");
    await form.getByLabel("Correo").fill("pedro@correo.cl");
    await pedro.screenshot({ path: testInfo.outputPath("payer-form.png") });
    const saving = pedro.waitForRequest("**/api/data/rpc/save_payout_details");
    await form.getByRole("button", { name: "Guardar datos" }).click();
    await expect(form).toHaveCount(0);
    await expect(card(pedro)).toHaveCount(0);

    // Antes del cierre los montos pueden cambiar: no se copia ni se marca nada.
    await nav(ana, "Resumen");
    await expect(line(ana, "Le debes $12.400 a Pedro")).toBeVisible();
    await expect(ana.getByRole("button", { name: "Ya pagué" })).toHaveCount(0);

    await nav(page, "Resumen");
    await page.getByRole("button", { name: "Cerrar cuenta" }).click();
    await page.getByRole("dialog").getByRole("button", { name: /^Sí, / }).click();
    await nav(pedro, "Resumen");
    await expect(transfers(pedro).getByText(/^Faltan por pagarte: /)).toBeVisible();
    await expect(card(pedro)).toContainText("Banco de Chile · termina en 4567");

    const mine = line(ana, /a Pedro$/).filter({ hasText: /Le (debes|pagaste)/ });
    await mine.getByRole("button", { name: "Copiar" }).click();
    await expect(mine.getByRole("status")).toHaveText("Datos copiados");
    expect(await ana.evaluate(() => navigator.clipboard.readText())).toBe(
      "Pedro Soto\n12.345.678-5\nBanco de Chile\nCuenta corriente\n001234567\npedro@correo.cl\n$12.400",
    );
    await expect(line(ana, "Cata le debe $12.400 a Pedro").getByRole("button", { name: "Ya pagué" })).toHaveCount(0);

    await transfers(ana).screenshot({ path: testInfo.outputPath("debtor-lines.png") });

    // Compartir usa el menú del teléfono con el mismo texto.
    await ana.evaluate(() => {
      Object.defineProperty(navigator, "share", { configurable: true, value: (d: ShareData) => { document.title = d.text ?? ""; return Promise.resolve(); } });
    });
    await mine.getByRole("button", { name: "Compartir" }).click();
    await expect(ana).toHaveTitle(/^Pedro Soto .*\$12\.400$/);

    const paying = ana.waitForRequest("**/api/data/rpc/set_transfer_paid");
    await mine.getByRole("button", { name: "Ya pagué" }).click();
    await expect(line(ana, "Le pagaste $12.400 a Pedro")).toBeVisible();
    await expect(transfers(pedro).getByText("Falta por pagarte: Cata")).toBeVisible();
    await expect(line(pedro, "Ana te pagó $12.400")).toContainText("Pagado");
    await transfers(pedro).screenshot({ path: testInfo.outputPath("payer-live.png") });
    await mine.getByRole("button", { name: "Deshacer" }).click();
    await expect(transfers(pedro).getByText(/^Faltan por pagarte: /)).toBeVisible();
    await mine.getByRole("button", { name: "Ya pagué" }).click();
    await page.getByRole("button", { name: "Ya pagué" }).click();
    await expect(transfers(pedro).getByText("Ya te pagaron todos")).toBeVisible();
    await expect(card(pedro)).toHaveCount(0);
    await mine.getByRole("button", { name: "Deshacer" }).click();
    await expect(card(pedro)).toContainText("Ingresa tus datos de transferencia para que puedan pagarte.");
    await expect(mine.getByRole("button", { name: "Copiar" })).toHaveCount(0);

    // Alguien de fuera no lee los datos, y quien no pagó no puede dejar los suyos.
    const save = await saving;
    const { cookie, origin } = await (await paying).allHeaders();
    const denied = await request.post(save.url(), { headers: { cookie, origin }, data: save.postDataJSON() as object });
    expect(await denied.json()).toMatchObject({ message: "not payer" });
    const outsider = await browser.newContext({ baseURL });
    contexts.push(outsider);
    const guest = await outsider.request.post("/api/session/guest", { headers: { origin: baseURL ?? "" } });
    expect(guest.ok()).toBe(true);
    const { p_bill_id: billId } = save.postDataJSON() as { p_bill_id: string };
    const seen = await Promise.all(["payout_details", "transfer_payments"].map(async (table) => {
      const res = await outsider.request.get(`/api/data/${table}?bill_id=eq.${billId}`);
      return [res.status(), await res.json()] as const;
    }));
    expect(seen).toEqual([[200, []], [200, []]]);
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
  }
});
