import { expect, test, type Page } from "@playwright/test";

function tableNav(page: Page) {
  return page.getByRole("navigation", { name: "Outing navigation" });
}

async function openEnglishTab(page: Page, name: "Receipts" | "Summary" | "Games" | "QR") {
  const bubble = tableNav(page).getByRole("link", { name });
  await bubble.click();
  await expect(bubble).toHaveAttribute("aria-current", "page");
}

test("top navbar ES / EN toggle switches live, persists across reloads, honors ?lang=en and fits from 320px", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  // Default locale is Chilean Spanish ("es") even when browser locale is en-US.
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /Divide las boletas/);
  const esToggle = page.getByRole("group", { name: "Idioma" }).first();
  await expect(esToggle).toBeVisible();
  await expect(esToggle.getByRole("button", { name: "ES" })).toHaveAttribute("aria-pressed", "true");
  await expect(esToggle.getByRole("button", { name: "EN" })).toHaveAttribute("aria-pressed", "false");

  // Switching to English updates copy, <html lang> and meta description immediately without reload.
  await esToggle.getByRole("button", { name: "EN" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /Split outing receipts/);
  const enToggle = page.getByRole("group", { name: "Language" }).first();
  await expect(enToggle.getByRole("button", { name: "EN" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: /The bill belongs to everyone/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "New outing" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Demo", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "My outings", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Privacy", exact: true })).toBeVisible();

  // Persists across full page reload.
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: /The bill belongs to everyone/ })).toBeVisible();

  // Visible in top navbars across Privacy, Join outing, Join group and My outings without overflow from 320px.
  for (const [hash, heading] of [
    ["/#/privacidad", "Privacy"],
    ["/#/m/A1B2C3", "Join the outing"],
    ["/#/g/A1B2C3", "Join group"],
    ["/#/salidas", "My outings"],
  ] as const) {
    await page.goto(hash);
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await expect(page.getByRole("group", { name: "Language" }).first()).toBeVisible();
  }

  await page.goto("/#/privacidad");
  await expect(page.getByText("Inactive groups are deleted after 90 days.")).toBeVisible();

  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ["/", "/#/salidas", "/#/privacidad"]) {
      await page.goto(path);
      const toggle = page.getByRole("group", { name: "Language" }).first();
      await expect(toggle).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }

  // Fresh browser context opening /?lang=en starts directly in English; /?lang=es switches back.
  const judgeContext = await browser.newContext();
  try {
    const judge = await judgeContext.newPage();
    await judge.goto(`${baseURL}/?lang=en`);
    await expect(judge.locator("html")).toHaveAttribute("lang", "en");
    await expect(judge.getByRole("heading", { name: /The bill belongs to everyone/ })).toBeVisible();

    await judge.goto(`${baseURL}/?lang=es`);
    await expect(judge.locator("html")).toHaveAttribute("lang", "es");
    await expect(judge.getByRole("heading", { name: /La boleta es de todos/ })).toBeVisible();
  } finally {
    await judgeContext.close();
  }
});

test("full English journey for AWS judges: demo, table navbars at 320-1280px, minigames, groups, bank details and shareable summary", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?lang=en");

  // 1. Demo profile and outing flow in English (My outings -> Dividir -> Review -> QR -> Minigames lobby & practice).
  await page.getByRole("button", { name: "Demo", exact: true }).click();
  await expect(page).toHaveURL(/\/demo#\/salidas$/);
  await page.getByLabel("Your name", { exact: true }).fill("Alex");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "My outings" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Demo", exact: true })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Groups" })).toContainText("Crew");
  await expect(page.getByRole("region", { name: "In progress" })).toContainText("Café La Esquina");
  await expect(page.getByRole("region", { name: "Past outings" })).toContainText("Fuente La Chilena");
  await page.getByRole("link", { name: /Café La Esquina/ }).click();

  await expect(page.getByText("Demo · Step 1 of 2")).toBeVisible();
  await expect(page.getByRole("heading", { name: "How do you want to split it?" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Language" })).toBeVisible();
  await page.getByRole("button", { name: /^By item/ }).click();

  await expect(page.getByRole("heading", { name: "Review the receipt" })).toBeVisible();
  await expect(page.getByText("Matches the receipt")).toBeVisible();
  await expect(page.getByRole("group", { name: "Language" })).toBeVisible();
  await page.getByRole("button", { name: "Looks good, create outing" }).click();

  await expect(page.getByText("Demo · Step 2 of 2")).toBeVisible();
  await expect(page.getByRole("group", { name: "Language" })).toBeVisible();
  await page.getByRole("button", { name: "Go to outing" }).click();

  // Verify TableShell navbar + toggle fit cleanly at 320, 390 and 1280 px.
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.locator(".table-top").getByRole("link", { name: "My outings" })).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".table-top .pill-indigo")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".table-top .pill-outline")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".table-top .pill-outline")).not.toContainText(/people|person/);
    await expect(page.locator(".table-top").getByRole("group", { name: "Language" })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (width <= 390) {
      expect((await page.locator(".table-top > div").boundingBox())!.height).toBeLessThanOrEqual(60);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });

  // Minigames lobby, game catalog (Classics + For the boldest) and warm-up practice with topbar toggle.
  await openEnglishTab(page, "Games");
  await expect(page.getByRole("heading", { name: "Game lobby" })).toBeVisible();
  await page.getByRole("button", { name: "Change", exact: true }).click();
  const gameDialog = page.getByRole("dialog", { name: "Choose a game" });
  await expect(gameDialog.getByRole("tab", { name: "Classics" })).toBeVisible();
  await gameDialog.getByRole("tab", { name: "For the boldest" }).click();
  await expect(gameDialog.getByRole("radio", { name: /^Roulette\./ })).toBeVisible();
  await gameDialog.getByRole("tab", { name: "Classics" }).click();
  await gameDialog.getByRole("button", { name: "Choose difficulty" }).click();
  const diffDialog = page.getByRole("dialog", { name: "Choose difficulty" });
  await expect(diffDialog.getByRole("radio", { name: /^Normal\./ })).toBeVisible();
  await diffDialog.getByRole("button", { name: "Done", exact: true }).click();

  await page.getByRole("button", { name: "Practice Reflexes (Normal)" }).click();
  await expect(page.getByText("Practice · Unranked")).toBeVisible();
  await expect(page.locator(".practice-overlay").getByRole("group", { name: "Language" })).toBeVisible();
  await page.getByRole("button", { name: "Exit" }).click();
  await expect(page.getByRole("heading", { name: "Game lobby" })).toBeVisible();

  // 2. Recurring group, dark camera toggle, equal split, English bank details, close & English WhatsApp summary.
  await page.locator(".table-top").getByRole("link", { name: "My outings" }).click();
  await expect(page.getByRole("heading", { name: "My outings" })).toBeVisible();
  await page.getByRole("button", { name: "New group" }).click();
  const groupDialog = page.getByRole("dialog", { name: "New group" });
  await groupDialog.getByLabel("Group name").fill("AWS Jury");
  await groupDialog.getByLabel("Your name in the group").fill("Alex");
  await groupDialog.getByRole("button", { name: "Create group" }).click();

  await expect(page.getByRole("heading", { name: "AWS Jury" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Language" })).toBeVisible();
  const groupCode = (await page.locator(".code").textContent())?.trim() ?? "";
  expect(groupCode).toHaveLength(6);

  const guestContext = await browser.newContext();
  try {
    const guest = await guestContext.newPage();
    await guest.goto(`${baseURL}/?lang=en#/g/${groupCode}`);
    await guest.getByLabel("Your name", { exact: true }).fill("Sam");
    await guest.getByRole("button", { name: "Join group" }).click();
    await expect(guest.getByRole("heading", { name: "AWS Jury" })).toBeVisible();
    await expect(guest.getByText("Members (2)")).toBeVisible();

    await page.reload();
    await expect(page.getByText("Members (2)")).toBeVisible();
    await page.getByRole("button", { name: "New outing" }).click();

    // Upload screen shows LanguageToggle in .step-top and translated receipt upload options.
    await expect(page.getByRole("heading", { name: "Upload a photo of the receipt" })).toBeVisible();
    await expect(page.locator(".step-top").getByRole("group", { name: "Language" })).toBeVisible();
    await page.getByRole("link", { name: "Split equally, total only" }).click();
    await page.getByLabel("Outing name").fill("Team dinner");
    await page.getByLabel("Receipt total").fill("10000");
    await page.getByRole("button", { name: "Looks good, create outing" }).click();
    await page.getByRole("button", { name: "Go to outing" }).click();

    // Sam joins the outing from the group and confirms before Alex closes it.
    await guest.reload();
    await guest.getByRole("button", { name: /Team dinner/ }).click();
    const joinOuting = guest.getByRole("dialog", { name: "Join this outing?" });
    await joinOuting.getByRole("button", { name: "Join", exact: true }).click();
    await expect(guest.getByRole("heading", { name: "Split equally" })).toBeVisible();
    await page.reload();

    await openEnglishTab(page, "Summary");
    await page.getByRole("button", { name: "Add details" }).click();
    const payoutDialog = page.getByRole("dialog", { name: "Your bank transfer details" });
    await payoutDialog
      .getByLabel("Paste the full transfer text from your bank")
      .fill("Name: Alex Rivera\nBank: Banco de Chile\nAccount type: Checking\nAccount number: 1234567");
    await payoutDialog.getByRole("button", { name: "Save details" }).click();
    await expect(payoutDialog).toBeHidden();
    await expect(page.getByText("Banco de Chile · ending in 4567")).toBeVisible();

    await page.getByRole("button", { name: "Close outing" }).click();
    await page.getByRole("dialog", { name: "Close the outing?" }).getByRole("button", { name: "Yes, close" }).click();
    await expect(page.getByRole("heading", { name: "Outing closed" })).toBeVisible();

    await page.getByRole("button", { name: "Share summary" }).click();
    const summaryDialog = page.getByRole("dialog", { name: "Shareable summary" });
    const preview = summaryDialog.getByLabel("Summary text");
    await expect(preview).toContainText("Summary for Team dinner");
    await expect(preview).toContainText("Each person's share:");
    await expect(preview).toContainText("Sam pays Alex: $5.000");
    await summaryDialog.getByLabel("Include bank transfer details").check();
    await expect(preview).toContainText("Bank transfer details:");
    await expect(preview).toContainText("1234567");
    await summaryDialog.getByRole("button", { name: "Close" }).click();

    // Toggling ES in the top navbar restores Chilean Spanish immediately without reloading.
    await page.locator(".table-top").getByRole("group", { name: "Language" }).getByRole("button", { name: "ES" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page.getByRole("heading", { name: "Salida cerrada" })).toBeVisible();
  } finally {
    await guestContext.close();
  }
});
