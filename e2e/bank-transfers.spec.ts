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
  await page.getByRole("button", { name: "Nueva salida" }).first().click();
  await page.getByLabel("Tu nombre").fill("Cata");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("link", { name: "Partes iguales, solo con el total" }).click();
  await page.getByLabel("Nombre de la salida").fill("Pizzería");
  await page.getByLabel("Total de la boleta").fill("37200");
  await page.getByRole("button", { name: /crear la salida/ }).click();
  const code = await page.locator(".qr-code").textContent() ?? "";
  await page.getByRole("button", { name: "Ir a la salida" }).click();

  const contexts = await Promise.all(["Pedro", "Ana"].map(() => browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, permissions: ["clipboard-read", "clipboard-write"] })));
  try {
    const [pedro, ana] = await Promise.all(contexts.map((c) => c.newPage()));
    await join(pedro, code, "Pedro");
    await join(ana, code, "Ana");

    // Solo se los pide a quien pagó: al cambiar el pagador, cambia a quién se los pide.
    const card = (p: Page) => p.getByRole("region", { name: "Tus datos de transferencia" });
    await nav(page, "Resumen");
    await expect(card(page)).toBeVisible();
    await nav(page, "Boletas");
    await page.getByRole("combobox", { name: "Quién pagó Pizzería" }).selectOption({ label: "Pedro" });
    await nav(page, "Resumen");
    await expect(card(page)).toHaveCount(0);
    await nav(pedro, "Resumen");
    await expect(card(pedro)).toBeVisible();
    await nav(ana, "Resumen");
    await expect(card(ana)).toHaveCount(0);
    await pedro.screenshot({ path: testInfo.outputPath("payer-prompt.png") });

    await card(pedro).getByRole("button", { name: "Agregar datos" }).click();
    const form = pedro.getByRole("dialog");
    const paste = form.getByLabel("Pega aquí el texto completo que te da tu banco");
    const read = form.getByLabel("Datos leídos");
    await paste.fill("Pedro Soto\nBanco de Chile\nCuenta corriente 00-123-4567");
    await expect(form.getByRole("button", { name: "Guardar datos" })).toBeEnabled();
    await paste.fill("Pedro Soto\nRUT: 12.345.678-9\nBanco de Chile\nCuenta corriente 00-123-4567");
    await expect(form.getByText("Revisa el RUT, la cédula o el RIF. Puedes quitarlo del texto.")).toBeVisible();
    await expect(form.getByRole("button", { name: "Guardar datos" })).toBeDisabled();
    // Un texto con cédula, cuenta de 20 dígitos y aclaraciones también se separa.
    await paste.fill([
      "**Datos para Transferencia**", "- **Banco:** Banco de Venezuela (0102)", "- **Tipo de Cuenta:** Corriente",
      "- **Número de Cuenta:** 0102-0123-45-0000123456 *(20 dígitos)*", "- **Titular:** María Pérez",
      "- **Cédula / RIF:** V-12.345.678 *(o J-12345678-9 si es empresa)*", "- **Correo electrónico:** maria.perez@ejemplo.com *(opcional)*",
    ].join("\n"));
    await expect(read).toHaveText("TitularMaría PérezCédula o RIFV-12.345.678BancoBanco de VenezuelaTipo de cuentaCuenta corrienteNúmero de cuenta01020123450000123456Correomaria.perez@ejemplo.com");
    await pedro.screenshot({ path: testInfo.outputPath("payer-form-cedula.png") });
    await form.getByRole("button", { name: "Guardar datos" }).click();
    await expect(form).toHaveCount(0);
    await nav(pedro, "Resumen");
    await card(pedro).getByRole("button", { name: "Editar" }).click();
    await paste.fill("Nombre: Pedro Soto\nRUT: 12.345.678-5\nBanco: Banco de Chile\nTipo de cuenta: Cuenta Corriente\nN° de cuenta: 00-123-4567\nEmail: pedro@correo.cl");
    await expect(read).toContainText("001234567");
    await pedro.screenshot({ path: testInfo.outputPath("payer-form.png") });
    const saving = pedro.waitForRequest("**/api/data/rpc/save_payout_details");
    await form.getByRole("button", { name: "Guardar datos" }).click();
    await expect(form).toHaveCount(0);
    await nav(pedro, "Boletas");
    await expect(card(pedro)).toHaveCount(0);
    await expect(pedro.getByRole("group", { name: "Transferencias" })).toHaveCount(0);

    // Antes del cierre los montos pueden cambiar: no se copia ni se marca nada.
    await nav(ana, "Resumen");
    await expect(line(ana, "Debes transferir $12.400 a Pedro")).toBeVisible();
    await expect(ana.getByRole("button", { name: "Ya pagué" })).toHaveCount(0);

    await nav(page, "Resumen");
    await page.getByRole("button", { name: "Cerrar salida" }).click();
    await page.getByRole("dialog").getByRole("button", { name: /^Sí, / }).click();
    await nav(pedro, "Resumen");
    await expect(transfers(pedro).getByText(/^Faltan por pagarte: /)).toBeVisible();
    await expect(card(pedro)).toContainText("Banco de Chile · termina en 4567");

    const mine = line(ana, /a Pedro$/).filter({ hasText: /(Debes transferir|Le pagaste)/ });
    await mine.getByRole("button", { name: "Copiar" }).click();
    await expect(mine.getByRole("status")).toHaveText("Datos copiados");
    expect((await ana.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n")).toBe(
      "Pedro Soto\n12.345.678-5\nBanco de Chile\nCuenta corriente\n001234567\npedro@correo.cl",
    );
    // Quien solo debe ve su transferencia, no la de otra persona.
    await expect(transfers(ana).locator(".transfer")).toHaveCount(1);
    await expect(transfers(ana)).not.toContainText("Cata");

    await transfers(ana).screenshot({ path: testInfo.outputPath("debtor-lines.png") });

    // Compartir usa el menú del teléfono con el mismo texto.
    await ana.evaluate(() => {
      Object.defineProperty(navigator, "share", { configurable: true, value: (d: ShareData) => { document.title = d.text ?? ""; return Promise.resolve(); } });
    });
    await mine.getByRole("button", { name: "Compartir" }).click();
    await expect(ana).toHaveTitle(/^Pedro Soto .*pedro@correo\.cl$/);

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
