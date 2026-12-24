import path from "node:path";
import { defineConfig } from "@playwright/test";
import { DATA_DIR, frontendEnv } from "./scripts/dev/config.mjs";

// Runs the built app against the disposable stack: `npm run test:e2e`.
const port = Number(process.env.E2E_PORT ?? 3200);
const url = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: path.join(DATA_DIR, "e2e"),
  // The tests share one household, so they take turns.
  workers: 1,
  timeout: 40_000,
  expect: { timeout: 10_000 },
  reporter: "list",
  use: {
    baseURL: url,
    browserName: "chromium",
    viewport: { width: 1280, height: 900 },
    locale: "en-GB",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run start -- --hostname 127.0.0.1 --port ${port}`,
    url: `${url}/api/health`,
    reuseExistingServer: false,
    env: frontendEnv({
      FRONTEND_PUBLIC_URL: url,
      FRONTEND_DATA_DIR: path.join(DATA_DIR, "e2e-frontend"),
    }),
  },
});
