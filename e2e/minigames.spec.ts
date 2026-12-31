import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 } });

async function openLobby(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Nueva salida" }).first().click();
  await page.getByLabel("Tu nombre").fill("Cata");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await page.getByLabel("Nombre de la salida").fill("Juegos nuevos");
  await page.getByLabel("Detalle").fill("Pizza");
  await page.getByLabel("Monto", { exact: true }).fill("8000");
  await page.getByRole("button", { name: "Listo", exact: true }).click();
  await page.getByLabel("Total impreso en la boleta").fill("8000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await page.getByRole("navigation", { name: "Navegación de la salida" }).getByRole("link", { name: "Juegos" }).click();
  await expect(page.getByRole("heading", { name: "Lobby de la salida" })).toBeVisible();
}

const openPicker = (page: Page) => page.getByRole("button", { name: "Cambiar", exact: true }).click();
const picked = (page: Page) => page.locator(".coverflow-caption .t");

async function swipe(page: Page, dx: number, { release = true } = {}) {
  const stage = (await page.locator(".coverflow-stage").boundingBox())!;
  const x = stage.x + stage.width / 2;
  const y = stage.y + 70;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y, { steps: 5 });
  await page.mouse.move(x + dx, y, { steps: 5 });
  // Sin impulso: el dedo se detiene antes de soltar.
  await page.waitForTimeout(120);
  if (release) await page.mouse.up();
}

/** Deslizamiento con el dedo que se suelta en movimiento. */
async function flick(page: Page, dx: number) {
  const stage = (await page.locator(".coverflow-stage").boundingBox())!;
  const x = stage.x + stage.width / 2;
  const y = stage.y + 70;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: string, at?: number) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at == null ? [] : [{ x: at, y }] } as never);
  await touch("touchStart", x);
  for (let i = 1; i <= 4; i++) { await touch("touchMove", x + (dx * i) / 4); await page.waitForTimeout(12); }
  await touch("touchEnd");
  await page.waitForTimeout(450);
}

test("the game is chosen from a cover flow by swiping, tapping a cover or using the arrow keys", async ({ page }, testInfo) => {
  await openLobby(page);
  await openPicker(page);
  const sheet = page.getByRole("dialog", { name: "Elige el juego" });
  await expect(sheet.getByRole("tab", { name: "Clásicos" })).toHaveAttribute("aria-selected", "true");
  await expect(sheet.getByRole("group", { name: "Juego", exact: true }).getByRole("radio")).toHaveCount(8);
  await expect(picked(page)).toHaveText("Reflejos");

  // La sección «Para los más valientes» agrupa Ruleta y Cara o sello en su propio carrusel.
  await sheet.getByRole("tab", { name: "Para los más valientes" }).click();
  const braveGroup = sheet.getByRole("group", { name: "Para los más valientes", exact: true });
  await expect(braveGroup.getByRole("radio")).toHaveCount(2);
  await expect(picked(page)).toHaveText("Ruleta");
  await braveGroup.getByRole("radio", { name: /^Ruleta\./ }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(picked(page)).toHaveText("Cara o sello");
  await sheet.getByRole("tab", { name: "Clásicos" }).click();
  await expect(picked(page)).toHaveText("Reflejos");

  // Mientras se arrastra se ve el juego del centro, pero se elige recién al soltar.
  await swipe(page, -168, { release: false });
  await expect(picked(page)).toHaveText("Latido grupal");
  await expect(sheet.getByRole("radio", { name: /^Reflejos/ })).toBeChecked();
  await page.mouse.up();
  await expect(sheet.getByRole("radio", { name: /^Latido grupal/ })).toBeChecked();

  // Un toque rápido y corto con el dedo avanza una sola portada.
  await flick(page, 30);
  await expect(sheet.getByRole("radio", { name: /^Pulso/ })).toBeChecked();
  await flick(page, -30);
  await expect(sheet.getByRole("radio", { name: /^Latido grupal/ })).toBeChecked();
  await flick(page, 150);
  await expect(sheet.getByRole("radio", { name: /^Reflejos/ })).toBeChecked();
  await swipe(page, -168);

  // Pasarse del borde deja el primero elegido.
  await swipe(page, 180);
  await expect(sheet.getByRole("radio", { name: /^Reflejos/ })).toBeChecked();

  // Tocar una portada lateral la trae al centro.
  await page.waitForTimeout(450);
  const center = (await page.locator('[data-cover="reflejos"]').boundingBox())!;
  await page.mouse.click(center.x + center.width + 14, center.y + 70);
  await expect(sheet.getByRole("radio", { name: /^Pulso/ })).toBeChecked();

  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(picked(page)).toHaveText("Puntería");
  await page.waitForTimeout(450);
  await page.screenshot({ path: testInfo.outputPath("coverflow.png") });

  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await sheet.locator(".sheet").evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
    await page.screenshot({ path: testInfo.outputPath(`coverflow-${width}.png`) });
  }

  // La ventana se cierra con su botón y deja el juego elegido; el recargo se elige aparte, en el lobby.
  await expect(sheet.getByText(/recargo/i)).toHaveCount(0);
  await sheet.getByRole("button", { name: "Cerrar", exact: true }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Juego elegido" })).toContainText("Puntería");

  await page.getByRole("button", { name: "Recargo Sin recargo" }).click();
  const recargo = page.getByRole("dialog", { name: "Recargo al último" });
  await recargo.getByRole("radio", { name: /^Porcentaje/ }).check({ force: true });
  await expect(recargo).toContainText("El último paga un % extra sobre lo suyo");
  await recargo.getByRole("button", { name: "15%", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: testInfo.outputPath("recargo.png") });
  await recargo.getByRole("button", { name: "Cerrar", exact: true }).click();
  await expect(page.getByRole("button", { name: "Recargo 15% al último" })).toBeVisible();
  await page.getByRole("button", { name: "Recargo 15% al último" }).click();
  await recargo.getByRole("radio", { name: /^Monto fijo/ }).check({ force: true });
  await recargo.getByRole("button", { name: "$5.000", exact: true }).click();
  await recargo.getByLabel("Monto fijo del recargo").fill("3500");
  await recargo.getByRole("button", { name: "Listo", exact: true }).click();
  await expect(page.getByRole("button", { name: "Recargo $3.500 al último" })).toBeVisible();
  await page.getByRole("button", { name: "Recargo $3.500 al último" }).click();
  await recargo.getByRole("radio", { name: /^Sin recargo/ }).check({ force: true });
  await recargo.getByRole("button", { name: "Listo", exact: true }).click();
  await expect(page.getByRole("button", { name: "Recargo Sin recargo" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Iniciar Puntería" })).toBeEnabled();
});

/** Un promedio bajo 100 ms por paso no es humano y no cuenta. */
const humanPace = (page: Page) => page.waitForTimeout(120);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

const PLAY: { game: string; unit: string; color: string; play: (page: Page) => Promise<void> }[] = [
  {
    game: "Puntería", unit: "ms por blanco", color: "rgb(75, 76, 240)", play: async (page) => {
      await page.locator(".aim-miss").dispatchEvent("pointerdown");
      await expect(page.getByText("+0,3 s por errores")).toBeVisible();
      for (let i = 1; i <= 10; i++) {
        await expect(page.getByText(`Blanco ${i} de 10`)).toBeVisible();
        await humanPace(page);
        await button(page, "Blanco").click();
      }
    },
  },
  {
    game: "Orden", unit: "ms por número", color: "rgb(255, 210, 63)", play: async (page) => {
      await button(page, "5").click();
      await expect(page.getByText("+0,5 s por errores")).toBeVisible();
      for (let i = 1; i <= 12; i++) {
        await humanPace(page);
        await button(page, String(i)).click();
      }
    },
  },
  {
    game: "Colores", unit: "ms por palabra", color: "rgb(22, 22, 26)", play: async (page) => {
      for (let i = 1; i <= 8; i++) {
        await expect(page.getByText(`Palabra ${i} de 8`)).toBeVisible();
        const word = page.locator(".ink-word");
        if (i === 1) {
          await button(page, (await word.textContent())!).click();
          await expect(page.getByText("+1,0 s por errores")).toBeVisible();
        }
        await humanPace(page);
        await page.getByRole("button", { name: new RegExp(`^${await word.getAttribute("data-ink")}$`, "i") }).click();
      }
    },
  },
  {
    game: "Memoria", unit: "ms por carta", color: "rgb(15, 123, 108)", play: async (page) => {
      const card = (n: number) => page.getByRole("button", { name: new RegExp(`^Carta ${n}:`) });
      const symbols: string[] = [];
      for (let n = 1; n <= 12; n++) {
        await expect(page.locator(".memory-card.up:not(.used)")).toHaveCount(n % 2 ? 0 : 1);
        await card(n).click();
        symbols.push((await card(n).getAttribute("aria-label"))!.split(": ")[1]);
      }
      await expect(page.locator(".memory-card.up:not(.used)")).toHaveCount(0);
      for (const symbol of new Set(symbols)) {
        const [a, b] = symbols.flatMap((s, i) => (s === symbol ? [i + 1] : []));
        // Un par destapado de corrido en la primera pasada ya quedó resuelto.
        if (a % 2 && b === a + 1) continue;
        await card(a).click();
        await card(b).click();
      }
    },
  },
  {
    game: "El distinto", unit: "ms por tablero", color: "rgb(233, 226, 255)", play: async (page) => {
      for (let i = 1; i <= 6; i++) {
        await expect(page.getByText(`Tablero ${i} de 6`)).toBeVisible();
        const odd = await page.locator(".board-tile").evaluateAll((all) => {
          const colors = all.map((el) => (el as HTMLElement).style.background);
          return colors.findIndex((c) => colors.filter((x) => x === c).length === 1);
        });
        await humanPace(page);
        await page.locator(".board-tile").nth(odd).click();
      }
    },
  },
];

for (const { game, unit, color, play } of PLAY) {
  test(`plays ${game} and saves the score`, async ({ page }, testInfo) => {
    await openLobby(page);
    await openPicker(page);
    const radio = page.getByRole("radio", { name: new RegExp(`^${game}\\.`) });
    await radio.focus();
    await page.keyboard.press("Space");
    await expect(radio).toBeChecked();
    await button(page, "Listo").click();
    await button(page, `Iniciar ${game}`).click();
    await expect(page.locator(".game")).toContainText("Toca para empezar", { timeout: 10_000 });
    await page.locator(".game").click();
    await expect(page.locator(".board")).toBeVisible({ timeout: 5_000 });
    await page.screenshot({ path: testInfo.outputPath("juego.png") });
    expect(await page.locator(".board").evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
    // Por dentro, el juego lleva el color de su portada.
    const background = () => page.locator(".game").evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await background()).toBe(color);
    await play(page);
    const ranking = page.getByRole("button", { name: "Ver ranking" });
    await expect(ranking).toBeVisible();
    await expect(page.getByText(/^Tú: \d+ ms$/)).toBeVisible();
    expect(await background()).toBe(color);
    await ranking.click();
    await page.reload();
    await expect(page.getByRole("listitem").filter({ hasText: "Tú" })).toContainText(unit);
  });
}

async function createEqualTableWithGuest(page: Page, browser: Parameters<Parameters<typeof test>[1]>[0]["browser"], baseURL: string | undefined) {
  await page.goto("/");
  await page.getByRole("button", { name: "Nueva salida" }).first().click();
  await page.getByLabel("Tu nombre").fill("Cata");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("link", { name: "Partes iguales, solo con el total" }).click();
  await page.getByLabel("Total de la boleta").fill("10000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  const code = (await page.locator(".qr-code").textContent()) ?? "";
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  await page.getByRole("link", { name: "Ver boleta" }).click();
  await page.getByRole("group", { name: /^Propina de/ }).getByRole("button", { name: "10%" }).click();
  await page.getByRole("navigation", { name: "Navegación de la salida" }).getByRole("link", { name: "Juegos" }).click();
  await expect(page.getByRole("heading", { name: "Lobby de la salida" })).toBeVisible();

  const guestContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const guest = await guestContext.newPage();
  await guest.goto(`${baseURL}/#/m/${code}`);
  await guest.getByLabel("Tu nombre").fill("Gabo");
  await guest.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(guest.getByRole("heading", { name: "Boletas (1)" })).toBeVisible();
  await guest.getByRole("navigation", { name: "Navegación de la salida" }).getByRole("link", { name: "Juegos" }).click();
  await expect(guest.getByRole("heading", { name: "Lobby de la salida" })).toBeVisible();

  return { guestContext, guest };
}

async function pickGame(page: Page, game: string) {
  await openPicker(page);
  if (game === "Ruleta" || game === "Cara o sello") {
    await page.getByRole("tab", { name: "Para los más valientes" }).click();
  }
  const radio = page.getByRole("radio", { name: new RegExp(`^${game}\\.`) });
  await radio.focus();
  await page.keyboard.press("Space");
  await expect(radio).toBeChecked();
  await button(page, "Listo").click();
}

test("plays Ruleta with two players, syncs the same winner and leaves them at $0 including tip", async ({ page, browser, baseURL }) => {
  const { guestContext, guest } = await createEqualTableWithGuest(page, browser, baseURL);
  try {
    await pickGame(page, "Ruleta");
    await expect(page.getByRole("button", { name: "Recargo Uno no paga" })).toBeDisabled();
    await expect(guest.getByRole("region", { name: "Juego elegido" })).toContainText("Uno no paga", { timeout: 10_000 });
    await guest.getByRole("button", { name: "Estoy listo" }).click();
    await expect(button(page, "Iniciar Ruleta")).toBeEnabled({ timeout: 10_000 });
    await button(page, "Iniciar Ruleta").click();

    await expect(page.getByRole("button", { name: "Ver resultado" })).toBeVisible({ timeout: 15_000 });
    await expect(guest.getByRole("button", { name: "Ver resultado" })).toBeVisible({ timeout: 15_000 });

    const hostWon = await page.getByRole("heading", { name: "No pagas" }).isVisible();
    if (hostWon) {
      await expect(guest.getByRole("heading", { name: "Cata no paga" })).toBeVisible();
    } else {
      await expect(page.getByRole("heading", { name: "Gabo no paga" })).toBeVisible();
      await expect(guest.getByRole("heading", { name: "No pagas" })).toBeVisible();
    }

    await page.getByRole("button", { name: "Ver el resumen final" }).click();
    await expect(page.getByRole("region", { name: "Cada uno debe" })).toBeVisible();
    const amounts = await page.getByRole("region", { name: "Cada uno debe" }).locator(".debe-row").allInnerTexts();
    const values = amounts.map((t) => Number((t.match(/\$[\d.]+(?!.*\$)/s)?.[0] ?? "").replace(/\D/g, ""))).toSorted((a, b) => a - b);
    expect(values).toEqual([0, 11000]);
  } finally {
    await guestContext.close();
  }
});

test("plays Cara o sello with lobby consent, live observer view and double-or-nothing totals", async ({ page, browser, baseURL }) => {
  const { guestContext, guest } = await createEqualTableWithGuest(page, browser, baseURL);
  try {
    await pickGame(page, "Cara o sello");
    await page.getByRole("button", { name: /^Quién se la juega/ }).click();
    const targetDialog = page.getByRole("dialog", { name: "Quién se la juega" });
    await targetDialog.getByRole("radio", { name: "Gabo" }).check({ force: true });
    await targetDialog.getByRole("button", { name: "Listo", exact: true }).click();

    await expect(guest.getByRole("region", { name: "Juego elegido" })).toContainText("Tú no pagas o pagas doble", { timeout: 10_000 });
    await guest.getByRole("button", { name: "Estoy listo" }).click();
    await expect(button(page, "Iniciar Cara o sello")).toBeEnabled({ timeout: 10_000 });
    await button(page, "Iniciar Cara o sello").click();

    await expect(page.getByRole("heading", { name: "Observando" })).toBeVisible({ timeout: 10_000 });
    await expect(guest.getByRole("button", { name: "Cara", exact: true })).toBeVisible({ timeout: 10_000 });
    await guest.getByRole("button", { name: "Cara", exact: true }).click();

    await expect(guest.getByRole("button", { name: "Ver resultado" })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("button", { name: "Ver resultado" })).toBeVisible({ timeout: 10_000 });

    await page.getByRole("button", { name: "Ver el resumen final" }).click();
    await expect(page.getByRole("region", { name: "Cada uno debe" })).toBeVisible();
    const amounts = await page.getByRole("region", { name: "Cada uno debe" }).locator(".debe-row").allInnerTexts();
    const values = amounts.map((t) => Number((t.match(/\$[\d.]+(?!.*\$)/s)?.[0] ?? "").replace(/\D/g, ""))).toSorted((a, b) => a - b);
    expect(values).toEqual([0, 11000]);
  } finally {
    await guestContext.close();
  }
});
