import { expect, test } from "@playwright/test";

const billId = "a1b2c3d4-576b-4a7b-ac0a-ff47020237b3";
const receiptId = "b2c3d4e5-6f0e-4a35-9d0c-1f2f0b7f6a11";

test("la tabla tras escanear muestra columna de cantidad y marca datos por revisar", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/session", (route) => route.fulfill({ json: { uid: "host" } }));
  await page.route("**/api/data/**", async (route) => {
    const url = new URL(route.request().url());
    const endpoint = url.pathname.replace("/api/data/", "");
    if (endpoint === "bills") {
      return route.fulfill({ json: [{ id: billId, code: "ABC123", host_id: "host", status: "review", merchant: "El Rey de las Micheladas", currency: "CLP" }] });
    }
    if (endpoint === "bill_members") {
      return route.fulfill({ json: [{ bill_id: billId, user_id: "host", name: "Augusto", is_host: true }] });
    }
    if (endpoint === "receipts") {
      return route.fulfill({
        json: [{
          id: receiptId, bill_id: billId, status: "review", split_mode: "items",
          merchant: "EL REY DE LAS MICHELADAS", total: 26670, parse_ok: false, tip_pct: 10,
          raw_parse: {
            merchant: "EL REY DE LAS MICHELADAS",
            items: [
              { name: "Cristal 500cc", qty: "2", unit_price: "2.990", line_total: "5.980" },
              { name: "Hielo cubos", qty: "2", unit_price: "1.490", line_total: "3.500" },
              { name: "Mojito XL", qty: "1", line_total: "17.190" },
            ],
            subtotal: "$26,670",
            tip_percent: "10%",
            tip_amount: "$2,670",
            total: "$29,337.=",
          },
        }],
      });
    }
    if (endpoint === "items") {
      return route.fulfill({
        json: [
          { id: "i1", bill_id: billId, receipt_id: receiptId, kind: "item", name: "Cristal 500cc", qty: 2, unit_price: 2990, line_total: 5980, position: 0 },
          { id: "i2", bill_id: billId, receipt_id: receiptId, kind: "item", name: "Hielo cubos", qty: 2, unit_price: 1490, line_total: 3500, position: 1 },
          { id: "i3", bill_id: billId, receipt_id: receiptId, kind: "item", name: "Mojito XL", qty: 1, unit_price: null, line_total: 17190, position: 2 },
        ],
      });
    }
    return route.fulfill({ json: [] });
  });

  await page.goto(`/#/b/${billId}/items/${receiptId}`);
  await expect(page.getByRole("heading", { name: "Revisa la boleta" })).toBeVisible();

  // La tabla muestra la columna de cantidad y las cantidades de cada ítem.
  await expect(page.locator(".read-head")).toContainText("Cant.");
  await expect(page.locator(".read-qty")).toHaveText(["2", "2", "1"]);

  // El ítem cuyo qty × unit_price no coincide queda marcado como Por revisar.
  const hielo = page.getByRole("button", { name: "Editar Hielo cubos" });
  await expect(hielo).toContainText("Por revisar");
  await expect(hielo).toHaveAccessibleDescription("Cantidad × precio unitario no coincide con el monto");

  // La diferencia de redondeo en el total con propina también se muestra por revisar.
  await expect(page.getByRole("status")).toContainText("Por revisar");
  await expect(page.getByText("El total impreso no cuadra exactamente con consumo más propina.")).toBeVisible();

  // La propina sugerida del 10% queda precargada desde la boleta.
  await expect(page.getByRole("group", { name: "Propina de la boleta" }).getByRole("button", { name: "10%", exact: true }))
    .toHaveAttribute("aria-pressed", "true");

  await page.screenshot({ path: testInfo.outputPath("review-table.png"), fullPage: true });

  // Al editar la cantidad/monto y confirmar con Listo, se limpia la marca de esa fila.
  await hielo.click();
  await page.getByLabel("Cant.").fill("3");
  await page.getByRole("button", { name: "Listo" }).click();
  await expect(page.locator(".read-qty")).toHaveText(["2", "3", "1"]);
  await expect(page.getByRole("button", { name: "Editar Hielo cubos" })).not.toContainText("Por revisar");
});
