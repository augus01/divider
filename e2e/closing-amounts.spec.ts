import { expect, test, type Page } from "@playwright/test";

const NAMES = ["Cata", "Gabo", "Ana"];
const pesos = (text: string) => Number(text.replace(/\D/g, ""));

/** Montos por persona que muestra la lista de Resumen, con el nombre propio en vez de «Tú». */
async function shownAmounts(page: Page, region: "Cada uno debe" | "Cada uno paga", me: string) {
  const rows = page.getByRole("region", { name: region }).locator(".debe-row");
  await expect(rows).toHaveCount(NAMES.length);
  const texts = await rows.allInnerTexts();
  return Object.fromEntries(NAMES.map((name) => {
    const row = texts.find((text) => text.includes(name === me ? "Tú" : name)) ?? "";
    return [name, pesos(row.match(/\$[\d.]+(?!.*\$)/s)?.[0] ?? "")];
  }));
}

test("with leftover pesos, tip and a surcharge, everyone sees before closing exactly what is saved", async ({ page, browser, baseURL }) => {
  const creating = page.waitForResponse("**/api/data/rpc/create_bill");
  await page.goto("/");
  await page.getByRole("button", { name: "Nueva salida" }).first().click();
  await page.getByLabel("Tu nombre").fill("Cata");
  await page.getByRole("button", { name: "Continuar" }).click();
  const created = await creating;
  const rest = created.url().replace("/rpc/create_bill", "");
  const { id } = await created.json();
  await page.getByRole("link", { name: "Partes iguales, solo con el total" }).click();
  await page.getByLabel("Total de la boleta").fill("187651");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  const code = await page.locator(".qr-code").textContent();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await page.getByRole("link", { name: "Ver boleta" }).click();
  await page.getByRole("group", { name: /^Propina de/ }).getByRole("button", { name: "10%" }).click();

  const contexts = await Promise.all([1, 2].map(() => browser.newContext()));
  try {
    const guests = await Promise.all(contexts.map((c) => c.newPage()));
    const people = [page, ...guests];
    for (const [i, guest] of guests.entries()) {
      await guest.goto(`${baseURL}/#/m/${code}`);
      await guest.getByLabel("Tu nombre").fill(NAMES[i + 1]);
      await guest.getByRole("button", { name: "Entrar", exact: true }).click();
      await expect(guest.getByRole("heading", { name: "Partes iguales" })).toBeVisible();
    }
    const rpcs = await Promise.all(people.map(async (p) => {
      const [req] = await Promise.all([
        p.waitForRequest((r) => r.url().includes("/api/data/game_scores")),
        p.goto(`${baseURL}/#/b/${id}/minijuegos`),
      ]);
      const { cookie } = await req.allHeaders();
      const headers = { cookie, origin: new URL(req.url()).origin };
      return async (name: string, data: object) => {
        const res = await p.request.post(`${rest}/rpc/${name}`, { data, headers });
        expect(res.ok()).toBe(true);
        return res.json();
      };
    }));
    const round = await rpcs[0]("create_game_round", { p_bill_id: id, p_game: "reflejos", p_castigo_kind: "recargo", p_castigo_pct: 20 });
    for (const [i, ms] of [200, 400, 300].entries()) await rpcs[i]("submit_game_score", { p_round_id: round.id, p_score_ms: ms });

    for (const p of people) await p.goto(`${baseURL}/#/b/${id}/resumen`);
    await expect(page.getByRole("group", { name: "Tu parte", exact: true })).toContainText("descuento");
    await expect(guests[0].getByRole("group", { name: "Tu parte", exact: true })).toContainText("recargo");
    const before = await shownAmounts(page, "Cada uno debe", "Cata");
    expect(Object.values(before).reduce((a, b) => a + b, 0)).toBe(187651 + 18765);
    expect(before.Gabo).toBeGreaterThan(before.Ana);
    for (const [i, guest] of guests.entries()) {
      await expect.poll(() => shownAmounts(guest, "Cada uno debe", NAMES[i + 1])).toEqual(before);
    }

    await page.getByRole("button", { name: "Cerrar salida" }).click();
    const dialog = page.getByRole("dialog");
    const confirmed = await dialog.getByLabel("Cada uno paga, con el juego").locator("dd").allInnerTexts();
    expect(confirmed.map(pesos).toSorted()).toEqual(Object.values(before).toSorted());

    const closing = page.waitForRequest("**/api/data/rpc/close_bill");
    await dialog.getByRole("button", { name: "Sí, cerrar" }).click();
    const { cookie, origin } = await (await closing).allHeaders();
    await expect(page.getByRole("region", { name: "Cada uno paga" })).toBeVisible();
    const members = await (await page.request.get(`${rest}/bill_members?bill_id=eq.${id}&select=name,amount_due`, { headers: { cookie, origin } })).json() as { name: string; amount_due: number }[];
    expect(Object.fromEntries(members.map((m) => [m.name, m.amount_due]))).toEqual(before);
    for (const [i, p] of people.entries()) {
      await expect(p.getByRole("region", { name: "Cada uno paga" })).toBeVisible();
      expect(await shownAmounts(p, "Cada uno paga", NAMES[i])).toEqual(before);
    }
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
  }
});
