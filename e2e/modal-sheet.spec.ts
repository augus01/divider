import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/session/guest", (route) => route.fulfill({ json: { uid: "fixture-host" } }));
});

test("Home focuses the name field and restores the exact opener without dismissing a pending submission", async ({ page }) => {
  const response = Promise.withResolvers<void>();
  await page.route("**/api/data/rpc/create_bill", async (route) => {
    await response.promise;
    await route.fulfill({ status: 400, json: { message: "No se pudo crear la salida." } });
  });
  await page.goto("/#/como-funciona");
  const trigger = page.getByRole("button", { name: "Nueva salida" }).last();
  await trigger.click();

  const sheet = page.getByRole("dialog", { name: "¿Cómo te llamas?" });
  const name = sheet.getByRole("textbox", { name: "Tu nombre" });
  const cancel = sheet.getByRole("button", { name: "Cancelar" });
  const submit = sheet.getByRole("button", { name: "Continuar" });
  await expect(name).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(cancel).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(name).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(sheet.getByText(/Escribe tu nombre/)).toBeVisible();

  try {
    await name.fill("Cata");
    await submit.click();
    await expect(cancel).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeVisible();
  } finally {
    response.resolve();
  }
  await expect(sheet.getByText("No pudimos crear la salida. Intenta de nuevo.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(trigger).toBeFocused();
});
