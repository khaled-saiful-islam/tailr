import { expect, test } from "@playwright/test";
import { accessible, DEMO, fitsTheScreen, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await signIn(page, DEMO.email, DEMO.password);
});

test("daily read: ask about a post, then pick the chat up again from Chats", async ({ page }) => {
  // A real answer from the real model: usually seconds, longer when it searches the web.
  test.setTimeout(180_000);
  await page.goto("/daily-read");
  const ask = page.getByRole("link", { name: /^(Ask|Your chat)\W/ }).first();
  // A first visit may still be putting the edition together; without posts there's nothing to ask.
  const ready = await ask.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  if (!ready) return;
  await ask.click();
  await expect(page).toHaveURL(/\/daily-read\/[^/]+\/chat$/);
  const chatUrl = page.url();

  const box = page.getByRole("textbox", { name: "Your question" });
  await expect(box).toBeVisible();
  // The demo account may have used today's questions.
  if (await box.isDisabled()) return;
  const starters = page.getByRole("group", { name: "Start with" });
  if (!(await starters.isVisible())) {
    await page.getByRole("button", { name: "Start over" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Start over" }).click();
  }
  await expect(page.getByRole("heading", { name: "Ask anything about this post" })).toBeVisible();
  await fitsTheScreen(page);
  await accessible(page);

  const starter = starters.getByRole("button").first();
  const question = await starter.innerText();
  await starter.click();
  const exchange = page.locator("ol[aria-label='Your chat'] > li").last();
  await expect(exchange).toContainText(question);
  const sources = exchange.getByRole("list", { name: "Sources" });
  await expect(sources.getByRole("link").first()).toBeVisible({ timeout: 120_000 });
  await expect(sources.getByRole("link").first()).toHaveAttribute("target", "_blank");
  await fitsTheScreen(page);
  await accessible(page);

  await page.getByRole("link", { name: "Daily Read", exact: true }).last().click();
  await expect(page).toHaveURL(/\/daily-read$/);
  await page.getByRole("tab", { name: /Chats/ }).click();
  const row = page.getByRole("tabpanel").getByRole("link").filter({ hasText: question });
  await expect(row).toContainText("You asked");
  await expect(row).toContainText("Continue");
  await fitsTheScreen(page);
  await accessible(page);

  await row.click();
  await expect(page).toHaveURL(chatUrl);
  await expect(page.locator("ol[aria-label='Your chat'] > li").last()).toContainText(question);
  await expect(
    page.locator("ol[aria-label='Your chat'] > li").last().getByRole("list", { name: "Sources" }),
  ).toBeVisible();

  // Leave the demo account's chats as they were.
  await page.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Start over" }).click();
  await expect(page.getByRole("heading", { name: "Ask anything about this post" })).toBeVisible();
});
