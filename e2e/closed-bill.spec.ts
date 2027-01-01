import { expect, test, type Page } from "@playwright/test";

async function fillItem(page: Page, name: string, amount: string) {
  await page.getByLabel("Detalle").fill(name);
  await page.getByLabel("Monto", { exact: true }).fill(amount);
  await page.getByRole("button", { name: "Listo", exact: true }).click();
}

function item(page: Page, name: string) {
  return page.locator(".list-row").filter({ has: page.getByText(name, { exact: true }) });
}

test("the host edits items while the bill is open and the server rejects item writes once it is closed", async ({ page, request }) => {
  const creating = page.waitForResponse("**/api/data/rpc/create_bill");
  await page.goto("/");
  await page.getByRole("button", { name: "Nueva salida" }).first().click();
  await page.getByLabel("Tu nombre").fill("Cata");
  await page.getByRole("button", { name: "Continuar" }).click();
  const created = await creating;
  const { cookie, origin } = await created.request().allHeaders();
  const headers = { cookie, origin, prefer: "return=representation" };
  const rest = created.url().replace("/rpc/create_bill", "");
  const { id } = await created.json();

  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await page.getByLabel("Nombre de la salida").fill("Bar de prueba");
  await fillItem(page, "Mojito", "6000");
  await page.getByRole("button", { name: "Agregar un ítem que falta" }).click();
  await fillItem(page, "Papas", "3500");
  const total = page.getByLabel("Total impreso en la boleta");
  const save = page.getByRole("button", { name: "Todo bien, crear la salida" });
  await total.fill("9500");
  await save.click();

  // Con la salida abierta, el anfitrión todavía corrige un precio desde la app.
  await page.getByRole("link", { name: "Volver a revisar la boleta" }).click();
  await page.getByRole("button", { name: "Editar Mojito" }).click();
  await fillItem(page, "Mojito", "6500");
  await total.fill("10000");
  await save.click();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await page.getByRole("link", { name: "Ver boleta" }).click();
  await expect(item(page, "Mojito")).toContainText("6.500");

  const items = async () => {
    const res = await request.get(`${rest}/items?bill_id=eq.${id}&select=id,name,line_total,receipt_id&order=position`, { headers });
    return (await res.json()) as { id: string; name: string; line_total: number; receipt_id: string }[];
  };
  const open = await items();
  expect(open.map((i) => [i.name, i.line_total])).toEqual([["Mojito", 6500], ["Papas", 3500]]);
  const [mojito] = open;

  for (const name of ["Mojito", "Papas"]) {
    const claimed = page.waitForResponse((res) => res.request().method() === "POST" && res.url().includes("/api/data/claims"));
    await item(page, name).getByRole("button", { name: "Es mío" }).click();
    expect((await claimed).ok()).toBeTruthy();
  }
  const nav = page.getByRole("navigation", { name: "Navegación de la salida" });
  await nav.getByRole("link", { name: "Resumen" }).click();
  await page.getByRole("button", { name: "Cerrar salida" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Sí, / }).click();
  await expect(page.getByRole("heading", { name: "Salida cerrada" })).toBeVisible();

  const extra = { bill_id: id, receipt_id: mojito.receipt_id, name: "Post", line_total: 100, position: 9 };
  for (const res of [
    await request.patch(`${rest}/items?id=eq.${mojito.id}`, { headers, data: { line_total: 1, unit_price: 1 } }),
    await request.post(`${rest}/items`, { headers, data: extra }),
    await request.delete(`${rest}/items?id=eq.${mojito.id}`, { headers }),
  ]) {
    expect(res.status()).toBe(404);
    expect(await res.json()).toMatchObject({ error: "Ruta no disponible." });
  }
  expect(await items()).toEqual(open);
});
