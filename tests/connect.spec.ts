import AxeBuilder from "@axe-core/playwright";
import { readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "./pw-fixtures.ts";

const pages = readdirSync("src/app/(app)", { recursive: true })
  .map(String)
  .filter((file) => path.basename(file) === "page.tsx")
  .map((file) =>
    `/${path.dirname(file)}`.replace("/.", "/").replace(/\[\w+\]/g, "1"),
  );

test("without a connection every page leads to the connect screen", async ({
  request,
}) => {
  expect(pages.length).toBeGreaterThan(25);
  for (const route of pages) {
    const response = await request.get(route);
    expect(response.status(), route).toBe(200);
    expect(new URL(response.url()).pathname, route).toBe("/connect");
  }
});

test("without a connection the server hands out no data", async ({
  request,
}) => {
  for (const route of [
    "/api/auth/me",
    "/api/entry/options",
    "/api/find?q=rent",
    "/api/export/accounts",
    "/api/attachments/1/download",
  ])
    expect((await request.get(route)).status(), route).toBe(401);
});

test("a token that does not work is explained", async ({ page }) => {
  await page.goto("/connect");
  const connect = page.getByRole("button", { name: "Connect" });
  await expect(connect).toBeDisabled();
  await page.getByLabel("Personal access token").fill("not-a-token");
  await connect.click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await expect(page).toHaveURL(/\/connect$/);
});

for (const theme of ["light", "dark"] as const)
  test(`the connect screen is accessible in ${theme} and fits a phone`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/connect");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBeLessThanOrEqual(0);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }
  });
