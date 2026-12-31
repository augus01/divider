import { expect, test, type Page } from "@playwright/test";

const billId = "cde28bcc-576b-4a7b-ac0a-ff47020237b3";
const receiptId = "5d0a5b0e-6f0e-4a35-9d0c-1f2f0b7f6a11";
const path = `receipts/${billId}/first/bab94eb8-91bf-4a8b-bfe3-dd6b6c6818ab`;

async function stubTable(page: Page, uid: string, receiptPath: string | null) {
  let name = "Cata";
  let deleted = false;
  let anonymizeAttempts = 0;
  const deletes: unknown[] = [];
  await page.route("**/api/session", (route) => route.fulfill({ json: { uid } }));
  await page.route("**/api/data/**", async (route) => {
    const url = new URL(route.request().url());
    const endpoint = url.pathname.replace("/api/data/", "");
    if (endpoint === "rpc/delete_bill") {
      deletes.push(route.request().postDataJSON());
      deleted = true;
      return route.fulfill({ json: receiptPath ? [receiptPath] : [] });
    }
    if (endpoint === "rpc/anonymize_my_data") {
      if (++anonymizeAttempts === 1) return route.fulfill({ status: 503, json: { error: "No disponible." } });
      expect(route.request().postDataJSON()).toEqual({ p_bill_id: billId });
      name = "Invitado 2";
      return route.fulfill({ status: 204 });
    }
    if (endpoint === "bills") return route.fulfill({ json: deleted ? [] : [{
      id: billId, host_id: "host", status: "closed", merchant: "Salida de prueba", currency: "CLP",
      created_at: "2026-12-28T12:00:00Z", receipt_path: receiptPath,
    }] });
    if (endpoint === "bill_members" && !url.searchParams.has("bill_id")) {
      return route.fulfill({ json: deleted ? [] : [{
        is_host: uid === "host",
        amount_due: uid === "host" ? 6500 : 3500,
        joined_at: "2026-12-28T12:00:00Z",
        bill: {
          id: billId, code: "ABC123", merchant: "Salida de prueba", status: "closed", total: 10000, currency: "CLP",
          created_at: "2026-12-28T12:00:00Z", closed_at: "2026-12-28T13:00:00Z",
          members: [{ user_id: "host" }, { user_id: "guest" }],
        },
      }] });
    }
    if (endpoint === "bill_members" && url.searchParams.has("bill_id")) {
      return route.fulfill({ json: [
        { bill_id: billId, user_id: "host", name: "Ana", is_host: true, amount_due: 6500 },
        { bill_id: billId, user_id: "guest", name, is_host: false, amount_due: 3500 },
      ] });
    }
    if (endpoint === "receipts" && receiptPath) {
      return route.fulfill({ json: [{
        id: receiptId, bill_id: billId, status: "open", split_mode: "items", merchant: "Pizzería", total: 10000,
        parse_ok: true, tip_pct: 0, photo_path: receiptPath,
      }] });
    }
    return route.fulfill({ json: [] });
  });
  return { deletes };
}

test("la política es pública y se abre desde el inicio o la URL directa", async ({ page }) => {
  await page.route("**/api/session", (route) => route.fulfill({ status: 503, json: { error: "Sin sesión." } }));
  await page.goto("/#/como-funciona");
  await expect(page.getByRole("heading", { name: "Tus datos duran lo que dura la salida." })).toBeVisible();
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Privacidad" })).toHaveAttribute("href", "#/privacidad");
  await page.getByRole("link", { name: "Cómo cuidamos tus datos" }).click();
  await expect(page.getByRole("heading", { name: "Privacidad", exact: true })).toBeVisible();
  await page.goto("/privacidad");
  await expect(page.getByText("[NOMBRE DEL RESPONSABLE]", { exact: false })).toBeVisible();
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Privacidad" })).toBeVisible();
});

test("un invitado anonimiza sus datos y vuelve a ver los mismos montos", async ({ page }) => {
  const { deletes } = await stubTable(page, "guest", null);
  await page.goto(`/#/b/${billId}`);
  await expect(page.getByRole("button", { name: "Borrar esta salida" })).toHaveCount(0);
  await page.getByRole("link", { name: "Resumen" }).click();
  const total = page.getByRole("region", { name: "Total de la salida" });
  await expect(total).toContainText("10.000");
  await page.getByRole("button", { name: "Borrar mis datos" }).click();
  const dialog = page.getByRole("dialog", { name: "¿Borrar tus datos?" });
  await dialog.getByRole("button", { name: "Borrar mis datos" }).click();
  await expect(dialog.getByRole("alert")).toContainText("No pudimos borrar tus datos");
  await dialog.getByRole("button", { name: "Borrar mis datos" }).click();
  const tuParte = page.getByRole("group", { name: "Tu parte" });
  await expect(tuParte).toContainText("Invitado 2");
  await expect(tuParte).toContainText("Tú");
  await expect(total).toContainText("10.000");
  expect(deletes).toEqual([]);
});

test("el anfitrión ve una foto retirada y confirma antes de eliminar la salida", async ({ page }) => {
  const { deletes } = await stubTable(page, "host", path);
  await page.route(`**/api/receipts/${billId}/${receiptId}/photo`, (route) => route.fulfill({ status: 404, json: { error: "No existe." } }));
  await page.goto(`/#/b/${billId}/detalle/${receiptId}`);
  await page.getByRole("button", { name: /^Ver foto de / }).click();
  const photo = page.getByRole("dialog", { name: /^Foto de / });
  await expect(photo.getByText("La foto ya se borró")).toBeVisible();
  await expect(photo.getByRole("img")).toHaveCount(0);
  await photo.getByRole("button", { name: "Cerrar" }).click();
  await page.goto(`/#/b/${billId}`);
  await expect(page.getByRole("banner").getByRole("button", { name: /Borrar/i })).toHaveCount(0);
  await page.goto("/#/salidas");

  const remove = page.getByRole("button", { name: "Borrar Salida de prueba" });
  await expect(remove).toHaveCSS("color", "rgb(255, 255, 255)");
  await remove.click();
  const confirm = page.getByRole("dialog", { name: "¿Borrar esta salida?" });
  await confirm.getByRole("button", { name: "Cancelar" }).click();
  expect(deletes).toEqual([]);
  await remove.click();
  await confirm.getByRole("button", { name: "Borrar esta salida" }).click();
  await expect(page.getByText("Todavía no tienes salidas.")).toBeVisible();
  expect(deletes).toEqual([{ p_bill_id: billId }]);
});

test("el anfitrión abre la foto de la boleta desde la revisión", async ({ page }) => {
  await stubTable(page, "host", path);
  const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await page.route(`**/api/receipts/${billId}/${receiptId}/photo`, (route) => route.fulfill({ status: 200, contentType: "image/png", body: pixel }));
  await page.goto(`/#/b/${billId}/revision/${receiptId}`);
  await page.getByRole("button", { name: /^Ver foto de / }).click();
  await expect(page.getByRole("dialog", { name: /^Foto de / }).getByRole("img", { name: /^Foto de la boleta/ })).toBeVisible();
});

test("el enlace de privacidad queda al fondo en las pantallas cortas", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/session", (route) => route.fulfill({ json: { uid: "guest" } }));
  await page.route("**/api/data/**", (route) => route.fulfill({ json: [] }));
  for (const target of ["/#/unirse", "/#/salidas"]) {
    await page.goto(target);
    const link = page.getByRole("contentinfo").getByRole("link", { name: "Privacidad" });
    await expect(link).toBeVisible();
    const box = (await link.boundingBox())!;
    expect(844 - (box.y + box.height)).toBeLessThanOrEqual(40);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
});

test("el enlace de privacidad queda al fondo de la salida, sobre las burbujas", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubTable(page, "host", null);
  await page.goto(`/#/b/${billId}`);
  const link = page.getByRole("contentinfo").getByRole("link", { name: "Privacidad" });
  await expect(link).toBeVisible();
  const box = (await link.boundingBox())!;
  const bubble = (await page.locator(".bubble-circle").first().boundingBox())!;
  const footer = (await page.getByRole("contentinfo").boundingBox())!;
  expect(box.y).toBeGreaterThan(844 - 180);
  expect(box.y + box.height).toBeLessThanOrEqual(bubble.y);
  expect(Math.round(footer.y + footer.height)).toBeGreaterThanOrEqual(843);
});
