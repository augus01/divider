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
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function pickGame(page: Page, game: string, difficulty: "Normal" | "Difícil" = "Normal") {
  await openPicker(page);
  const chance = game === "Ruleta" || game === "Cara o sello";
  if (chance) {
    await page.getByRole("tab", { name: "Para los más valientes" }).click();
  }
  const radio = page.getByRole("radio", { name: new RegExp(`^${game}\\.`) });
  await radio.focus();
  await page.keyboard.press("Space");
  await expect(radio).toBeChecked();
  if (chance) {
    await button(page, "Listo").click();
    return;
  }
  await button(page, "Elegir dificultad").click();
  await expect(page.getByRole("heading", { name: "Elige la dificultad" })).toBeVisible();
  if (difficulty === "Difícil") {
    const hardRadio = page.getByRole("radio", { name: /^Difícil\./ });
    await hardRadio.focus();
    await page.keyboard.press("Space");
    await expect(hardRadio).toBeChecked();
  }
  await button(page, "Listo").click();
}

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

test("the game and difficulty are chosen from in-card cover flows and configured beside recargo", async ({ page }, testInfo) => {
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
  await expect(sheet.locator(".coverflow-badge")).toHaveCount(0);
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

  // Transición en la misma card hacia el carrusel de dificultad.
  await sheet.getByRole("button", { name: "Elegir dificultad", exact: true }).click();
  const diffSheet = page.getByRole("dialog", { name: "Elige la dificultad" });
  const diffGroup = diffSheet.getByRole("group", { name: "Dificultad", exact: true });
  await expect(diffGroup.getByRole("radio")).toHaveCount(2);
  await expect(picked(page)).toHaveText("Normal");
  await diffGroup.getByRole("radio", { name: /^Normal\./ }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(picked(page)).toHaveText("Difícil");
  await expect(diffSheet).toContainText("desaparecen en 1,2 s");

  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await diffSheet.locator(".sheet").evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });

  // Puede volver a elegir juego sin cerrar la hoja y luego confirmar.
  await diffSheet.getByRole("button", { name: "← Cambiar juego" }).click();
  await expect(page.getByRole("dialog", { name: "Elige el juego" })).toBeVisible();
  await page.getByRole("button", { name: "Elegir dificultad", exact: true }).click();
  await expect(diffSheet.getByRole("radio", { name: /^Difícil\./ })).toBeChecked();
  await expect(diffSheet.getByText(/recargo/i)).toHaveCount(0);
  await diffSheet.getByRole("button", { name: "Listo", exact: true }).click();
  await expect(diffSheet).toHaveCount(0);

  await expect(page.getByRole("region", { name: "Juego elegido" })).toContainText("Puntería");
  await expect(page.getByRole("region", { name: "Juego elegido" })).toContainText("Nivel Difícil");

  // Botón de Nivel junto al recargo abre directo en el carrusel de dificultad.
  await page.getByRole("button", { name: "Nivel Difícil" }).click();
  await expect(page.getByRole("dialog", { name: "Elige la dificultad" })).toBeVisible();
  await page.getByRole("radio", { name: /^Normal\./ }).focus();
  await page.keyboard.press("Space");
  await button(page, "Listo").click();
  await expect(page.getByRole("button", { name: "Nivel Normal" })).toBeVisible();

  await page.getByRole("button", { name: "Recargo Sin recargo" }).click();
  const recargo = page.getByRole("dialog", { name: "Recargo al último" });
  await recargo.getByRole("radio", { name: /^Porcentaje/ }).check({ force: true });
  await expect(recargo).toContainText("El último paga un % extra sobre lo suyo");
  await recargo.getByRole("button", { name: "15%", exact: true }).click();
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
    await pickGame(page, game, "Normal");
    await button(page, `Iniciar ${game}`).click();
    await expect(page.locator(".game")).toContainText("Toca para empezar", { timeout: 10_000 });
    await page.locator(".game").click();
    await expect(page.locator(".board")).toBeVisible({ timeout: 5_000 });
    await page.screenshot({ path: testInfo.outputPath("juego.png") });
    expect(await page.locator(".board").evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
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

test("plays Colores, Memoria, El distinto and Puntería in Difícil (with reduced motion) and Reflejos early penalty", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openLobby(page);

  // Reflejos Normal: adelantarse suma +300 ms y no permite reintentar gratis.
  await button(page, "Iniciar Reflejos").click();
  await expect(page.locator(".game")).toContainText("Toca para empezar", { timeout: 10_000 });
  await page.locator(".game").click();
  await expect(page.getByRole("heading", { name: "Espera…" })).toBeVisible();
  await page.locator(".game").click();
  await expect(page.locator(".game")).toContainText("+300 ms acumulados");
  await page.locator(".game").click();
  await expect(page.getByRole("heading", { name: "Toca." })).toBeVisible({ timeout: 8_000 });
  await page.waitForTimeout(140);
  await page.locator(".game").click();
  await expect(page.getByRole("button", { name: "Ver ranking" })).toBeVisible();
  const reflejosScore = Number((await page.getByText(/^Tú: \d+ ms$/).textContent())?.match(/\d+/)?.[0] ?? 0);
  expect(reflejosScore).toBeGreaterThanOrEqual(400);
  await page.getByRole("button", { name: "Ver ranking" }).click();
  await page.getByRole("button", { name: "Otra ronda" }).click();

  // Colores Difícil: 12 palabras y cambio de regla en la 7.ª con aviso en pantalla.
  await pickGame(page, "Colores", "Difícil");
  await button(page, "Iniciar Colores").click();
  await expect(page.locator(".game")).toContainText("Toca para empezar", { timeout: 10_000 });
  await page.locator(".game").click();
  await expect(page.locator(".board")).toBeVisible({ timeout: 5_000 });
  for (let i = 1; i <= 12; i++) {
    await expect(page.getByText(`Palabra ${i} de 12`)).toBeVisible();
    const word = page.locator(".ink-word");
    const rule = await word.getAttribute("data-rule");
    if (i === 7) {
      await expect(page.locator(".rule-banner")).toContainText("Cambio de regla · Toca lo que dice la palabra");
      expect(rule).toBe("word");
    }
    const answer = rule === "word" ? await word.getAttribute("data-word-id") : await word.getAttribute("data-ink");
    await humanPace(page);
    await page.getByRole("button", { name: new RegExp(`^${answer}$`, "i") }).click();
  }
  await expect(page.getByRole("button", { name: "Ver ranking" })).toBeVisible();
  await page.getByRole("button", { name: "Ver ranking" }).click();
  await expect(page.locator(".eyebrow").first()).toContainText("Difícil");
  await page.getByRole("button", { name: "Otra ronda" }).click();

  // El distinto Difícil: 8 tableros hasta 6×6 sin desborde en 320 px.
  await page.setViewportSize({ width: 320, height: 844 });
  await pickGame(page, "El distinto", "Difícil");
  await button(page, "Iniciar El distinto").click();
  await expect(page.locator(".game")).toContainText("Toca para empezar", { timeout: 10_000 });
  await page.locator(".game").click();
  await expect(page.locator(".board")).toBeVisible({ timeout: 5_000 });
  for (let i = 1; i <= 8; i++) {
    await expect(page.getByText(`Tablero ${i} de 8`)).toBeVisible();
    if (i === 8) await expect(page.locator(".board-tile")).toHaveCount(36);
    expect(await page.locator(".board").evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
    const odd = await page.locator(".board-tile").evaluateAll((all) => {
      const colors = all.map((el) => (el as HTMLElement).style.background);
      return colors.findIndex((c) => colors.filter((x) => x === c).length === 1);
    });
    await humanPace(page);
    await page.locator(".board-tile").nth(odd).click();
  }
  await expect(page.getByRole("button", { name: "Ver ranking" })).toBeVisible();
  await page.getByRole("button", { name: "Ver ranking" }).click();
  await page.getByRole("button", { name: "Otra ronda" }).click();

  // Puntería Difícil con movimiento reducido: blancos chicos y últimos 3 sin movimiento.
  await page.setViewportSize({ width: 390, height: 844 });
  await pickGame(page, "Puntería", "Difícil");
  await button(page, "Iniciar Puntería").click();
  await expect(page.locator(".game")).toContainText("Toca para empezar", { timeout: 10_000 });
  await page.locator(".game").click();
  await expect(page.locator(".board")).toBeVisible({ timeout: 5_000 });
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByText(`Blanco ${i} de 10`)).toBeVisible();
    const target = button(page, "Blanco");
    await expect(target).toHaveClass(/aim-target-hard/);
    if (i >= 8) await expect(target).toHaveAttribute("data-moving", "false");
    await humanPace(page);
    await target.click();
  }
  await expect(page.getByRole("button", { name: "Ver ranking" })).toBeVisible();
});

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
  await guest.goto(`${baseURL}/m/${code}`);
  await guest.getByLabel("Tu nombre").fill("Gabo");
  await guest.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(guest.getByRole("navigation", { name: "Navegación de la salida" })).toBeVisible();
  await guest.getByRole("navigation", { name: "Navegación de la salida" }).getByRole("link", { name: "Juegos" }).click();
  await expect(guest.getByRole("heading", { name: "Lobby de la salida" })).toBeVisible();

  return { guestContext, guest };
}

test("el anfitrión no puede iniciar antes de conocer la presencia de los invitados", async ({ page, browser, baseURL }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nueva salida" }).first().click();
  await page.getByLabel("Tu nombre").fill("Cata");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("link", { name: "Partes iguales, solo con el total" }).click();
  await page.getByLabel("Total de la boleta").fill("10000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  const code = (await page.locator(".qr-code").textContent()) ?? "";
  await page.getByRole("button", { name: "Ir a la salida" }).click();
  const guestContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const guest = await guestContext.newPage();
    await guest.goto(`${baseURL}/m/${code}`);
    await guest.getByLabel("Tu nombre").fill("Gabo");
    await guest.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(guest.getByRole("navigation", { name: "Navegación de la salida" })).toBeVisible();

    // Red lenta: la sala no puede darse por lista antes de recibir la presencia real.
    await page.route("**/api/data/lobby_presence*", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await route.continue();
    });
    await page.getByRole("navigation", { name: "Navegación de la salida" }).getByRole("link", { name: "Juegos" }).click();
    await expect(page.getByRole("heading", { name: "Lobby de la salida" })).toBeVisible();
    const cta = page.locator(".lobby-cta");
    await expect(cta).toBeDisabled();
    await expect(cta).toHaveText("Cargando sala…");
    await expect(cta).toContainText("Esperando", { timeout: 10_000 });
    await expect(cta).toBeDisabled();

    await guest.getByRole("navigation", { name: "Navegación de la salida" }).getByRole("link", { name: "Juegos" }).click();
    await expect(guest.getByRole("heading", { name: "Lobby de la salida" })).toBeVisible();
    await guest.getByRole("button", { name: "Estoy listo" }).click();
    await expect(cta).toBeEnabled({ timeout: 10_000 });
    await page.unroute("**/api/data/lobby_presence*");
  } finally {
    await guestContext.close();
  }
});

test("syncs Difícil level, allows one-time practice without saving, and deals identical seeded Orden 16→1 boards to both players", async ({ page, browser, baseURL }) => {
  const { guestContext, guest } = await createEqualTableWithGuest(page, browser, baseURL);
  try {
    await pickGame(page, "Orden", "Difícil");
    await expect(guest.getByRole("region", { name: "Juego elegido" })).toContainText("Orden", { timeout: 10_000 });
    await expect(guest.getByRole("region", { name: "Juego elegido" })).toContainText("Nivel Difícil", { timeout: 10_000 });

    // El invitado practica una sola vez antes de la ronda sin guardar puntaje.
    await guest.getByRole("button", { name: "Practicar Orden (Difícil)" }).click();
    await expect(guest.locator(".practice-overlay")).toContainText("Práctica · No cuenta");
    await guest.locator(".practice-overlay").click();
    await expect(guest.locator(".board")).toBeVisible({ timeout: 5_000 });
    await guest.getByRole("button", { name: "Salir", exact: true }).click();
    await expect(guest.getByRole("button", { name: "Práctica usada para este juego" })).toBeDisabled();
    await expect(guest.getByRole("button", { name: /^Ranking/ })).toHaveCount(0);

    await guest.getByRole("button", { name: "Estoy listo" }).click();
    await expect(button(page, "Iniciar Orden")).toBeEnabled({ timeout: 10_000 });
    await button(page, "Iniciar Orden").click();

    await expect(page.locator(".game")).toContainText("Toca para empezar", { timeout: 10_000 });
    await expect(guest.locator(".game")).toContainText("Toca para empezar", { timeout: 10_000 });
    await page.locator(".game").click();
    await guest.locator(".game").click();
    await expect(page.locator(".board")).toBeVisible({ timeout: 5_000 });
    await expect(guest.locator(".board")).toBeVisible({ timeout: 5_000 });

    // Ambos teléfonos reciben exactamente el mismo tablero 4×4 (semilla = round.id).
    const hostOrder = await page.locator(".order-tile").allInnerTexts();
    const guestOrder = await guest.locator(".order-tile").allInnerTexts();
    expect(hostOrder).toHaveLength(16);
    expect(hostOrder).toEqual(guestOrder);
    expect(await page.locator(".board").evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);

    for (let n = 16; n >= 1; n--) {
      await humanPace(page);
      await button(page, String(n)).click();
    }
    await expect(page.getByRole("button", { name: "Ver ranking" })).toBeVisible();
  } finally {
    await guestContext.close();
  }
});

test("plays Ruleta with two players, syncs the same winner and leaves them at $0 including tip", async ({ page, browser, baseURL }) => {
  const { guestContext, guest } = await createEqualTableWithGuest(page, browser, baseURL);
  try {
    await pickGame(page, "Ruleta");
    await expect(page.getByRole("button", { name: "Recargo Uno no paga" })).toBeDisabled();
    await expect(page.getByRole("button", { name: /^Nivel/ })).toHaveCount(0);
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

test("landing switches occasions, problem comparison and steps", async ({ page }) => {
  await page.goto("/como-funciona");
  const asadoTab = page.getByRole("tab", { name: "Asado en casa" });
  await asadoTab.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".occ-copy h3")).toHaveText("Asado en casa");
  await expect(page.locator(".occ-tags")).toContainText("Carbón");
  const group = page.locator(".group-mock");
  await expect(group).toContainText("Los del lab");
  await expect(group).toContainText("Benja le debe $12.400 a Cata en total");
  await expect(group.locator(".group-outing")).toHaveCount(1);
  await expect(group.getByRole("button")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Forma tu grupo" })).toHaveAttribute("href", "/salidas");
  await expect(page.locator(".problem-side.messy")).toContainText("Sin Divider");
  await expect(page.locator(".problem-side.messy")).toContainText("Yo pagué la boleta");
  await expect(page.locator(".problem-side.clean")).toContainText("Con Divider");
  await expect(page.locator(".problem-rows li")).toHaveCount(4);
  await expect(page.locator(".problem-side.clean")).toContainText("$184.000");
  await expect(page.locator(".problem-side.clean")).not.toContainText("le transfiere");
  await expect(page.locator(".problem-side.messy")).toContainText("¿Y la propina quién la pone?");
  await expect(page.locator(".problem-side.clean")).toContainText("Cada uno ve su total");
  await expect(page.locator(".step-item")).toHaveCount(3);
  const claimStep = page.locator(".step-item", { hasText: "Cada uno elige sus gastos" });
  await expect(claimStep).toContainText("Entran con un QR o un link");
  await expect(claimStep.locator(".sv-qr")).toBeVisible();
  const screens = page.locator(".screens-grid");
  const beforeScreen = await screens.evaluate((el) => el.scrollLeft);
  await page.getByRole("button", { name: "Captura siguiente" }).click();
  await expect.poll(() => screens.evaluate((el) => el.scrollLeft)).toBeGreaterThan(beforeScreen);
});

test("landing shows the game carousel and the interactive surcharge", async ({ page }) => {
  await page.goto("/como-funciona");
  const games = page.locator(".games");
  for (const text of ["Monto fijo", "Normal o Difícil"]) {
    await expect(games).toContainText(text);
  }
  // El carrusel se divide igual que en el lobby: clásicos y para los más valientes.
  await expect(games.getByRole("tab", { name: "Clásicos" })).toHaveAttribute("aria-selected", "true");
  await expect(games.locator(".coverflow input[type=radio]")).toHaveCount(8);
  await expect(games.locator(".coverflow-caption .t")).toHaveText("Reflejos");
  await games.getByRole("button", { name: "Juego siguiente" }).click();
  await expect(games.locator(".coverflow-caption .t")).toHaveText("Pulso");
  await games.getByRole("button", { name: "Juego anterior" }).click();
  await expect(games.locator(".coverflow-caption .t")).toHaveText("Reflejos");

  const gameTabs = games.locator(".games-tabs");
  await gameTabs.getByRole("tab", { name: "Para los más valientes" }).click();
  await expect(games.locator(".coverflow input[type=radio]")).toHaveCount(2);
  await expect(games.getByRole("radio", { name: /^Ruleta\./ })).toHaveCount(1);
  await expect(games.getByRole("radio", { name: /^Cara o sello\./ })).toHaveCount(1);
  await expect(games.locator(".coverflow-caption .t")).toHaveText("Ruleta");
  await games.getByRole("button", { name: "Juego siguiente" }).click();
  await expect(games.locator(".coverflow-caption .t")).toHaveText("Cara o sello");
  await games.getByRole("button", { name: "Juego anterior" }).click();
  await expect(games.locator(".coverflow-caption .t")).toHaveText("Ruleta");
  await expect(games.locator(".coverflow-caption .d")).toContainText("no paga su parte");
  await gameTabs.getByRole("tab", { name: "Clásicos" }).click();
  await expect(games.locator(".coverflow-caption .t")).toHaveText("Reflejos");
  await expect(games.locator(".coverflow input[type=radio]")).toHaveCount(8);

  // Los castigos se eligen con toggles y muestran solo la opción activa.
  const stakeTabs = games.locator(".stake-toggles");
  const panel = games.locator(".stake-option.active");
  await expect(stakeTabs.getByRole("tab", { name: "Porcentaje (5 a 20%)" })).toHaveAttribute("aria-selected", "true");
  await expect(panel.locator(".stake-example")).toContainText("$11.000");
  await expect(panel.locator(".stake-example")).toContainText("$9.500");
  await panel.getByRole("button", { name: "20%", exact: true }).click();
  await expect(panel.locator(".stake-example")).toContainText("$12.000");
  await expect(panel.locator(".stake-example")).toContainText("$9.000");
  await stakeTabs.getByRole("tab", { name: "Monto fijo" }).click();
  await expect(panel.locator(".stake-example")).toContainText("$12.000");
  await panel.getByRole("button", { name: "$5.000", exact: true }).click();
  await expect(panel.locator(".stake-example")).toContainText("$15.000");
  await expect(panel.locator(".stake-example")).toContainText("$7.500");
  await expect(panel.locator(".stake-example")).toContainText("$30.000");
  await stakeTabs.getByRole("tab", { name: "Para los más valientes" }).click();
  await expect(panel.locator(".stake-brave")).toContainText("Cara o sello");
});

test.describe("landing games en escritorio", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("muestra el carrusel en una fila y los castigos en columnas sin toggles", async ({ page }) => {
    await page.goto("/como-funciona");
    const games = page.locator(".games");
    await expect(games.locator(".stake-toggles")).toBeHidden();
    await expect(games.locator(".stake-option")).toHaveCount(3);
    for (const name of ["Porcentaje (5 a 20%)", "Monto fijo", "Para los más valientes"]) {
      await expect(games.locator(".stake-option", { hasText: name })).toBeVisible();
    }
    await expect(games.locator(".stake-example")).toHaveCount(2);
    await expect(games.locator(".stake-brave")).toBeVisible();
    const gamesBox = await games.boundingBox();
    expect(gamesBox?.x).toBe(0);
    expect(gamesBox?.width).toBe(1440);
    const coverBox = await games.locator(".cover").first().boundingBox();
    expect(coverBox?.width).toBeGreaterThanOrEqual(220);
    const layout = await games.locator(".games-layout").evaluate((el) => {
      const showcase = el.querySelector(".games-showcase")?.getBoundingClientRect();
      const stakes = el.querySelector(".games-stakes")?.getBoundingClientRect();
      const cards = [...el.querySelectorAll(".stake-option")].map((card) => card.getBoundingClientRect());
      return {
        rows: Boolean(showcase && stakes && stakes.top >= showcase.bottom - 1),
        cardsRow: cards.every((card) => Math.abs(card.top - cards[0].top) <= 1),
        cardsColumns: cards.every((card, i) => i === 0 || card.left >= cards[i - 1].right - 1),
      };
    });
    expect(layout.rows).toBe(true);
    expect(layout.cardsRow).toBe(true);
    expect(layout.cardsColumns).toBe(true);
  });
});

test.describe("landing ocasiones en escritorio", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("mantiene el carrusel infinito con las nuevas ocasiones", async ({ page }) => {
    await page.goto("/como-funciona");
    const groups = page.locator(".occ-group");
    await expect(groups).toHaveCount(2);
    await expect(groups.first().getByRole("tab")).toHaveCount(12);
    const animation = await page.locator(".occ-track").evaluate((track) => {
      const style = getComputedStyle(track);
      const group = track.querySelector(".occ-group")?.getBoundingClientRect();
      const box = track.closest(".occ-carousel")?.getBoundingClientRect();
      return {
        name: style.animationName,
        state: style.animationPlayState,
        loop: Boolean(group && box && group.width >= box.width),
      };
    });
    expect(animation).toEqual({ name: "occ-marquee", state: "running", loop: true });
    const tab = groups.first().getByRole("tab", { name: "Fiestas Patrias" });
    await tab.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".occ-copy h3")).toHaveText("Fiestas Patrias");
    await expect(page.locator(".occ-tags")).toContainText("Empanadas");
  });
});
