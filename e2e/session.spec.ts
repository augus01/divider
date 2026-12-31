import { expect, test } from "@playwright/test";

test("passive visits do not create guests and a new page reuses the host cookie", async ({ page, context, browser }) => {
  const guestCalls: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/session/guest")) guestCalls.push(request.method());
  });
  await page.goto("/");
  await expect(page.locator(".logo-loader")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /La boleta es de todos/ })).toBeVisible();
  expect(await (await page.request.get("/api/session")).json()).toEqual({ uid: null });
  expect(guestCalls).toEqual([]);
  expect(await context.cookies()).toEqual([]);

  await page.getByRole("button", { name: "Nueva salida" }).first().click();
  await page.getByLabel("Tu nombre").fill("Cata");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("heading", { name: "Sube la foto de la boleta" })).toBeVisible();
  expect(guestCalls).toEqual(["POST"]);
  const cookies = await context.cookies();
  const sessionCookie = cookies.find((cookie) => cookie.name === "amplifygen3.session_token");
  expect(sessionCookie).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/" });
  expect(sessionCookie?.expires).toBeGreaterThan(Date.now() / 1000);
  const session = await (await page.request.get("/api/session")).json();
  expect(session.uid).toEqual(expect.any(String));

  const another = await context.newPage();
  await another.goto(page.url());
  await expect(another.getByRole("heading", { name: "Sube la foto de la boleta" })).toBeVisible();
  expect(await (await another.request.get("/api/session")).json()).toEqual(session);

  const outsider = await browser.newContext();
  try {
    const other = await outsider.newPage();
    await other.goto(page.url());
    await expect(other.getByRole("alert")).toContainText("No tienes una sesión para esta salida");
    expect(await (await other.request.get("/api/session")).json()).toEqual({ uid: null });
  } finally {
    await outsider.close();
  }
});
