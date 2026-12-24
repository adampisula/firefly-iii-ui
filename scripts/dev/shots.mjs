// Screenshots every main screen against the running dev stack.
//   npm run shots -- [--only=/budgets,/accounts] [--theme=dark|light]
//                    [--size=desktop|tablet|mobile] [--out=dir]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import { API_URL, DATA_DIR, FRONTEND_URL, requireToken } from "./config.mjs";

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [, key, value = "true"] = /^--([^=]+)=?(.*)$/.exec(arg);
    return [key, value || "true"];
  }),
);
const SIZES = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 900, height: 1100 },
  mobile: { width: 390, height: 844 },
};
const token = requireToken();
const first = async (resource) => {
  const response = await fetch(`${API_URL}/${resource}?limit=1`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  return (await response.json()).data?.[0]?.id;
};
const routes = args.only
  ? args.only.split(",")
  : [
      "/",
      "/transactions",
      `/transactions/${await first("transactions")}`,
      "/accounts",
      "/accounts/1",
      "/accounts/1/reconcile",
      "/budgets",
      `/budgets/${await first("budgets")}`,
      "/subscriptions",
      `/subscriptions/${await first("bills")}`,
      "/piggy-banks",
      `/piggy-banks/${await first("piggy-banks")}`,
      "/insights",
      "/categories",
      `/categories/${await first("categories")}`,
      "/tags",
      "/rules",
      "/rules/new",
      `/rules/${await first("rules")}`,
      "/recurrences",
      `/recurrences/${await first("recurrences")}`,
      "/assistant",
      "/assistant/settings",
      "/settings",
      "/currencies",
      "/exchange-rates",
      "/preferences",
      "/export",
      "/attachments",
      "/object-groups",
      "/link-types",
      "/maintenance",
      "/security",
      "/webhooks",
      "/administration",
      "/admin/users",
      "/help",
    ];
const sizes = args.size ? args.size.split(",") : ["desktop", "mobile"];
const theme = args.theme ?? "dark";
const out = path.resolve(args.out ?? path.join(DATA_DIR, "shots"));
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
let problems = 0;
for (const size of sizes) {
  const context = await browser.newContext({
    viewport: SIZES[size],
    colorScheme: theme,
    baseURL: FRONTEND_URL,
  });
  const login = await context.request.post("/api/auth/session", {
    data: { pat: token },
  });
  if (!login.ok()) throw new Error(`Login failed: ${await login.text()}`);
  const page = await context.newPage();
  const messages = [];
  page.on("pageerror", (error) =>
    messages.push(`page error: ${error.message}`),
  );
  page.on("console", (message) => {
    if (message.type() === "error")
      messages.push(`console: ${message.text().slice(0, 300)}`);
  });
  for (const route of routes) {
    messages.length = 0;
    const response = await page.goto(route, { waitUntil: "load" });
    await page.waitForTimeout(500);
    // The page itself never scrolls sideways, so also look for content that
    // sticks out of it without sitting in a scrollable box.
    const overflow = await page.evaluate(() => {
      const root = document.documentElement;
      if (root.scrollWidth > root.clientWidth) return "the document";
      const scrolls = (element) => {
        for (let up = element.parentElement; up; up = up.parentElement) {
          if (up.tagName === "MAIN") return false;
          if (/auto|scroll|hidden/.test(getComputedStyle(up).overflowX))
            return true;
        }
        return true;
      };
      const main = document.querySelector("main");
      const edge = main?.getBoundingClientRect().right ?? root.clientWidth;
      const wide = [...(main?.querySelectorAll("*") ?? [])].find(
        (element) =>
          element.checkVisibility() &&
          element.getBoundingClientRect().right > edge + 1 &&
          !scrolls(element),
      );
      return wide ? `${wide.tagName}.${wide.className}` : "";
    });
    const height = await page.evaluate(() =>
      Math.max(
        document.documentElement.scrollHeight,
        document.querySelector("main")?.scrollHeight ?? 0,
      ),
    );
    if (args.full !== "false")
      await page.setViewportSize({
        width: SIZES[size].width,
        height: Math.min(Math.max(height + 120, SIZES[size].height), 4000),
      });
    const name =
      route === "/" ? "overview" : route.slice(1).replace(/[^a-z0-9]+/gi, "-");
    await page.screenshot({
      path: path.join(out, `${name}.${size}.${theme}.png`),
    });
    await page.setViewportSize(SIZES[size]);
    const notes = [
      response && response.status() >= 400 ? `HTTP ${response.status()}` : "",
      overflow ? `too wide: ${overflow}` : "",
      ...messages,
    ].filter(Boolean);
    problems += notes.length;
    console.log(
      `${notes.length ? "✗" : "✓"} ${size} ${route} (${height}px) ${notes.join(" | ")}`,
    );
  }
  await context.close();
}
await browser.close();
console.log(`${problems} problem(s). Images in ${out}`);
process.exitCode = problems ? 1 : 0;
