import { expect, test } from "@playwright/test";
import { accessible, DEMO, fitsTheScreen, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await signIn(page, DEMO.email, DEMO.password);
});

test("learn: today's edition, saving a post and the Saved tab", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Learn" }).first().click();
  await expect(page).toHaveURL(/\/learn$/);

  const heading = page.getByRole("heading", { level: 1 });
  // A first visit may still be putting the edition together.
  await expect(heading).toContainText(
    /things? for you today|Nothing worth your time today|Putting today's edition together|Get started|set up/i,
    { timeout: 30_000 },
  );
  await expect(page.getByRole("tab", { name: "Today" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Saved" })).toBeVisible();
  await fitsTheScreen(page);
  await accessible(page);

  const save = page.getByRole("button", { name: /^Save/ }).first();
  if (await save.isVisible()) {
    const title = await page.getByRole("article").first().getByRole("heading").first().innerText();
    await save.click();
    await expect(page.getByRole("button", { name: /^Saved/ }).first()).toBeVisible();

    await page.getByRole("tab", { name: "Saved" }).click();
    await expect(page.getByRole("article").filter({ hasText: title })).toBeVisible();
    await fitsTheScreen(page);
    await accessible(page);

    // Leave the demo account as it was.
    await page.getByRole("article").filter({ hasText: title }).getByRole("button", { name: /^Saved/ }).click();
    await expect(page.getByRole("article").filter({ hasText: title })).toHaveCount(0);
  }
});

test("learn: what you see can be changed on the page", async ({ page }) => {
  await page.goto("/learn");
  const change = page.getByRole("button", { name: /change what you see/i });
  if (await change.isVisible({ timeout: 30_000 }).catch(() => false)) {
    await change.click();
    await expect(page.getByText("Using AI at work").first()).toBeVisible();
    await accessible(page);
  }
});

test("learn: an explainer opens on its own page and back", async ({ page }) => {
  await page.goto("/learn");
  // Checking runs the real collection; here it only has to be there.
  await expect(page.getByRole("button", { name: /Check for new posts|Checking the sources/ })).toBeVisible({
    timeout: 30_000,
  });
  const explainer = page.getByRole("link", { name: /^5-min explainer/ }).first();
  if (!(await explainer.isVisible().catch(() => false))) return;

  await explainer.click();
  await expect(page).toHaveURL(/\/learn\/[^/]+\/explainer$/);
  // Written now if nobody has it yet: about 15 seconds.
  await expect(page.getByRole("region", { name: "Key points" })).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole("heading", { level: 1 })).not.toBeEmpty();
  await expect(page.getByRole("link", { name: "Try the 30-min lab" })).toBeVisible();
  await fitsTheScreen(page);
  await accessible(page);

  await page.getByRole("link", { name: "Learn", exact: true }).first().click();
  await expect(page).toHaveURL(/\/learn$/);
});

test("home: shows what's in Learn", async ({ page }) => {
  await page.goto("/");
  const panel = page.getByRole("region", { name: /(New|Today) in Learn/ });
  if (!(await panel.isVisible({ timeout: 15_000 }).catch(() => false))) return;
  await expect(panel.getByRole("listitem").first()).toBeVisible();
  await panel.getByRole("link", { name: "Open Learn" }).click();
  await expect(page).toHaveURL(/\/learn$/);
});
