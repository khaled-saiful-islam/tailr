import { expect, test } from "@playwright/test";
import { accessible, DEMO, fitsTheScreen, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await signIn(page, DEMO.email, DEMO.password);
});

test("daily read: today's edition, saving a post and the Saved tab", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Daily Read" }).first().click();
  await expect(page).toHaveURL(/\/daily-read$/);

  const heading = page.getByRole("heading", { level: 1 });
  // A first visit may still be putting the edition together.
  await expect(heading).toContainText(
    /Today's edition|been through today's edition|Nothing worth your time today|Putting today's edition together|what you do first/i,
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

test("daily read: what you see can be changed on the page", async ({ page }) => {
  await page.goto("/daily-read");
  const change = page.getByRole("button", { name: /daily read settings/i });
  if (await change.isVisible({ timeout: 30_000 }).catch(() => false)) {
    await change.click();
    await expect(page.getByText("Using AI at work").first()).toBeVisible();
    await accessible(page);
  }
});

test("daily read: an explainer opens on its own page, and its post is read after", async ({ page }) => {
  // Writing the first explainer can take most of the 90s wait below, past the 60s default.
  test.setTimeout(180_000);
  await page.goto("/daily-read");
  // Checking runs the real collection; here it only has to be there.
  await expect(page.getByRole("button", { name: /Check for new posts|Checking the sources/ })).toBeVisible({
    timeout: 30_000,
  });
  const explainer = page.getByRole("link", { name: /^5-min explainer/ }).first();
  if (!(await explainer.isVisible().catch(() => false))) return;
  const title = await page.getByRole("article").first().getByRole("heading").first().innerText();

  await explainer.click();
  await expect(page).toHaveURL(/\/daily-read\/[^/]+\/explainer$/);
  // Written now if nobody has it yet: about 20 seconds.
  await expect(page.getByRole("region", { name: "The gist" })).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole("region", { name: "Example" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Key points" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).not.toBeEmpty();
  await expect(page.getByRole("link", { name: /min lab/i })).toHaveCount(0);
  await fitsTheScreen(page);
  await accessible(page);

  await page.getByRole("link", { name: "Daily Read", exact: true }).first().click();
  await expect(page).toHaveURL(/\/daily-read$/);
  const read = page.getByRole("article").filter({ hasText: title });
  await expect(read.getByText("Read", { exact: true })).toBeVisible();
});

test("daily read: an old lab link opens the explainer", async ({ page }) => {
  await page.goto("/daily-read");
  const explainer = page.getByRole("link", { name: /^5-min explainer/ }).first();
  if (!(await explainer.isVisible({ timeout: 30_000 }).catch(() => false))) return;
  const href = await explainer.getAttribute("href");
  await page.goto(href!.replace(/explainer$/, "lab"));
  await expect(page).toHaveURL(/\/daily-read\/[^/]+\/explainer$/);
});

test("home: shows what's in Daily Read", async ({ page }) => {
  await page.goto("/");
  const panel = page.getByRole("region", { name: "Daily Read" });
  if (!(await panel.isVisible({ timeout: 15_000 }).catch(() => false))) return;
  await expect(panel.getByRole("listitem").first()).toBeVisible();
  await panel.getByRole("link", { name: "Open Daily Read" }).click();
  await expect(page).toHaveURL(/\/daily-read$/);
});

test("daily read: an old Learn link still opens the page", async ({ page }) => {
  await page.goto("/learn");
  await expect(page).toHaveURL(/\/daily-read$/);
});
