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
  const joinTab = sheet.getByRole("tab", { name: "Unirme con código" });
  await expect(name).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(joinTab).toBeFocused();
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

test("Nueva salida lets you join an outing with a code from the same sheet", async ({ page }) => {
  await page.route("**/api/data/rpc/join_bill", (route) =>
    route.fulfill({ status: 400, json: { message: "not found" } }),
  );
  await page.route("**/api/data/rpc/view_closed_bill", (route) => route.fulfill({ json: null }));
  await page.goto("/#/como-funciona");
  await page.getByRole("button", { name: "Nueva salida" }).last().click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("tab", { name: "Unirme con código" }).click();
  await expect(sheet.getByRole("heading", { name: "Súmate a la salida" })).toBeVisible();
  const code = sheet.getByRole("textbox", { name: "Código de la salida" });
  await expect(code).toBeFocused();
  await sheet.getByRole("button", { name: "Unirme" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Escribe el código de la salida.");
  await code.fill("ab12cd");
  await expect(code).toHaveValue("AB12CD");
  await sheet.getByRole("textbox", { name: "Tu nombre" }).fill("Cata");
  const submission = page.waitForRequest("**/api/data/rpc/join_bill");
  await sheet.getByRole("button", { name: "Unirme" }).click();
  expect((await submission).postDataJSON()).toEqual({ bill_code: "AB12CD", member_name: "Cata" });
  await expect(sheet.getByRole("alert")).toHaveText("No encontramos una salida con ese código.");
});
