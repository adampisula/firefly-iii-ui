// End-to-end tests: starts the disposable backend, builds, runs the browser.
//   npm run test:e2e [-- --no-build] [playwright arguments]
import { spawnSync } from "node:child_process";
import { API_URL, ROOT, frontendEnv, requireToken } from "./config.mjs";
import { seed } from "./seed.mjs";
import { up } from "./stack.mjs";

const args = process.argv.slice(2);
const build = !args.includes("--no-build");
const run = (command, ...rest) => {
  const { status } = spawnSync(command, rest, {
    cwd: ROOT,
    stdio: "inherit",
    env: frontendEnv(),
  });
  if (status !== 0) process.exit(status ?? 1);
};

/** A test that was cut off cannot clean up; its records all start with "E2E". */
async function removeLeftovers() {
  const headers = {
    Authorization: `Bearer ${requireToken()}`,
    Accept: "application/json",
  };
  const list = async (path) => {
    const response = await fetch(`${API_URL}/${path}`, { headers });
    return response.ok ? (await response.json()).data : [];
  };
  for (const [kind, query] of [
    ["transactions", "search/transactions?query=E2E&limit=100"],
    ["accounts", "accounts?type=asset&limit=100"],
    ["bills", "bills?limit=100"],
    ["budgets", "budgets?limit=100"],
    ["piggy-banks", "piggy-banks?limit=100"],
    ["recurrences", "recurrences?limit=100"],
    ["rules", "rules?limit=100"],
    ["link-types", "link-types?limit=100"],
  ])
    for (const { id, attributes } of await list(query)) {
      const name =
        attributes.name ??
        attributes.title ??
        attributes.group_title ??
        attributes.transactions?.[0]?.description;
      if (String(name).startsWith("E2E "))
        await fetch(`${API_URL}/${kind}/${id}`, { method: "DELETE", headers });
    }
}

await up();
await seed();
await removeLeftovers();
if (build) run("npm", "run", "build");
run(
  "npx",
  "playwright",
  "test",
  "--config",
  "playwright.e2e.config.ts",
  ...args.filter((arg) => arg !== "--no-build"),
);
