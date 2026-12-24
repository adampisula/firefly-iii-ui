import AxeBuilder from "@axe-core/playwright";
import { api, expect, saved, test, unique, type Many } from "./app.ts";

test("search jumps to pages and finds transactions", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Control+k");
  await page.keyboard.type("exchange");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/exchange-rates$/);
  await page.keyboard.press("/");
  await page.keyboard.type("rent");
  await expect(
    page.getByRole("option", { name: /Rent/ }).first(),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("g");
  await page.keyboard.press("b");
  await expect(page).toHaveURL(/\/budgets/);
});

test("amounts can be hidden", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".k-money").first()).toContainText("€");
  await page.keyboard.press("h");
  await expect(page.locator(".k-money").first()).toContainText("•••••");
  await page.reload();
  await expect(page.locator(".k-money").first()).toContainText("•••••");
  await page.keyboard.press("h");
  await expect(page.locator(".k-money").first()).toContainText("€");
});

test("the chosen month moves along between pages", async ({ page }) => {
  await page.goto("/?period=2026-10");
  await page
    .getByRole("link", { name: "Budgets", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/budgets\?period=2026-10/);
});

test("appearance is kept", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Blue", exact: true }).click();
  await page.waitForTimeout(800);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(
    page.getByRole("button", { name: "Blue", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByText("More options").click();
  await page.getByRole("button", { name: "Back to the default look" }).click();
  await saved(page, "Appearance reset");
});

test("small settings forms save, change and delete", async ({ page }) => {
  const tag = unique("tag");
  await page.goto("/tags");
  await page.getByRole("button", { name: "Add tag" }).first().click();
  await page
    .getByRole("dialog")
    .getByLabel(/name|tag/i)
    .first()
    .fill(tag);
  await page.getByRole("dialog").locator('button[type="submit"]').click();
  await saved(page, /added|saved/i);
  await api("DELETE", `tags/${encodeURIComponent(tag)}`);

  // Dollars share their symbol with others: an edit may only send changes.
  await page.goto("/currencies");
  const row = page.getByRole("listitem").filter({ hasText: "US Dollar" });
  await row.getByRole("button", { name: "Edit" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save changes" })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();

  const link = unique("link");
  await page.goto("/link-types");
  await page.getByRole("button", { name: "Add link type" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Name").fill(link);
  await sheet.getByLabel("First transaction…").fill(`${link} covers`);
  await sheet.getByLabel("Second transaction…").fill(`${link} is covered by`);
  await sheet.getByRole("button", { name: "Add link type" }).click();
  const added = page.getByRole("listitem").filter({ hasText: link });
  await added.getByRole("button", { name: "Delete" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(added).toHaveCount(0);
  const types = await api<Many>("GET", "link-types?limit=100");
  expect(types.data.some((item) => item.attributes.name === link)).toBe(false);
});

test("downloads work", async ({ page }) => {
  const response = await page.request.get("/api/export/transactions");
  expect(response.ok()).toBe(true);
  expect(await response.text()).toContain("Rent");
});

const ROUTES = [
  "/",
  "/transactions",
  "/accounts",
  "/accounts/1",
  "/budgets",
  "/subscriptions",
  "/piggy-banks",
  "/insights",
  "/categories",
  "/rules/new",
  "/recurrences",
  "/settings",
  "/currencies",
  "/help",
];

for (const theme of ["light", "dark"] as const)
  test(`pages pass accessibility checks in ${theme}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    for (const route of ROUTES) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect
        .soft(
          violations.map(
            (item) => `${item.id}: ${item.nodes[0].html.slice(0, 160)}`,
          ),
          route,
        )
        .toEqual([]);
    }
  });

test("the add form passes accessibility checks and works on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await page.getByRole("button", { name: /^Add/ }).last().click();
  const sheet = page.getByRole("dialog", { name: "Add transaction" });
  await expect(sheet.getByLabel("Amount")).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
});
