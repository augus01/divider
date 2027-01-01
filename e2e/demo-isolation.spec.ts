import { expect, test } from "@playwright/test";

test("la demo vive aislada en /demo y no contamina la sesión normal", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  // Salida real en la sesión normal.
  await page.getByRole("button", { name: "Nueva salida" }).first().click();
  await page.getByLabel("Tu nombre").fill("Ana");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await page.getByLabel("Nombre de la salida").fill("Asado real");
  await page.getByLabel("Detalle").fill("Carbón");
  await page.getByLabel("Monto", { exact: true }).fill("10000");
  await page.getByRole("button", { name: "Listo", exact: true }).click();
  await page.getByLabel("Total impreso en la boleta").fill("10000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  await page.goto("/#/salidas");
  await expect(page.getByRole("region", { name: "En curso" })).toContainText("Asado real");

  // Botón Demo de Mis salidas normal → /demo#/salidas.
  await page.getByRole("button", { name: "Demo", exact: true }).click();
  await expect(page).toHaveURL(/\/demo#\/salidas$/);
  await page.getByLabel("Tu nombre").fill("Juez");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("heading", { name: "Mis salidas" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Grupos" })).toContainText("Crew");
  await expect(page.getByRole("region", { name: "En curso" })).toContainText("Café La Esquina");
  await expect(page.getByText("Asado real")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Demo", exact: true })).toHaveCount(0);

  // Una salida nueva dentro de demo se marca Demo y sigue aislada.
  const created = page.waitForResponse("**/api/data/rpc/create_bill");
  await page.getByRole("button", { name: "Nueva salida" }).click();
  expect((await (await created).json()).is_demo).toBe(true);
  await expect(page).toHaveURL(/\/demo#\/b\/[^/]+\/boleta$/);
  await page.goto("/demo#/salidas");
  await expect(page.getByRole("region", { name: "En curso" })).toContainText("Café La Esquina");

  // Recargar mantiene la demo.
  await page.reload();
  await expect(page.getByRole("region", { name: "Grupos" })).toContainText("Crew");
  await expect(page).toHaveURL(/\/demo#\/salidas$/);

  // La app normal conserva solo la salida real y el botón Demo.
  await page.goto("/#/salidas");
  await expect(page.getByRole("region", { name: "En curso" })).toContainText("Asado real");
  await expect(page.getByText("Café La Esquina")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Grupos" })).not.toContainText("Crew");
  await expect(page.getByRole("button", { name: "Demo", exact: true })).toBeVisible();

  // Otra ventana de navegador crea su propio perfil demo.
  const other = await browser.newContext();
  try {
    const fresh = await other.newPage();
    await fresh.goto(`${baseURL}/demo#/salidas`);
    await fresh.getByLabel("Tu nombre").fill("Otra Jueza");
    await fresh.getByRole("button", { name: "Continuar" }).click();
    await expect(fresh.getByRole("region", { name: "Grupos" })).toContainText("Crew");
  } finally {
    await other.close();
  }
});

test("entrar a /demo normaliza la ruta y el botón Demo del landing también entra", async ({ page }) => {
  await page.goto("/demo");
  await expect(page).toHaveURL(/\/demo#\/salidas$/);
  await expect(page.getByLabel("Tu nombre")).toBeVisible();

  await page.goto("/");
  await page.getByRole("button", { name: "Demo", exact: true }).click();
  await expect(page).toHaveURL(/\/demo#\/salidas$/);
  await expect(page.getByLabel("Tu nombre")).toBeVisible();
});

test("una sesión demo sin perfil vuelve a pedir el nombre en /demo#/salidas", async ({ page }) => {
  await page.goto("/demo#/m/NOEXISTE");
  await page.getByLabel("Tu nombre").fill("Juez");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.goto("/demo#/salidas");
  await expect(page.getByLabel("Tu nombre")).toBeVisible();
});
