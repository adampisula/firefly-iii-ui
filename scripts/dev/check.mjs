// Everything that should be green before a release, with one summary.
//   npm run check [-- --fast]   (--fast skips the build and browser parts)
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { ROOT } from "./config.mjs";

const fast = process.argv.includes("--fast");
const steps = [
  ["Versions", "check:version"],
  ["Plans", "validate:plans"],
  ["Types", "typecheck"],
  ["Lint", "lint"],
  ["Formatting", "format:check"],
  ["Unit tests", "test:unit"],
  // Only when the phone app's own packages are installed.
  ...(existsSync(path.join(ROOT, "mobile/node_modules"))
    ? [
        ["Phone app types", "typecheck", "--prefix", "mobile"],
        ["Phone app unit tests", "test", "--prefix", "mobile"],
      ]
    : []),
  ...(fast
    ? []
    : [
        ["Build", "build"],
        ["Production smoke test", "test:smoke:production"],
        ["Browser tests", "test:browser"],
        ["End-to-end tests", "test:e2e", "--", "--no-build"],
      ]),
];
const results = steps.map(([label, ...script]) => {
  const start = Date.now();
  const { status, stdout, stderr } = spawnSync("npm", ["run", ...script], {
    cwd: ROOT,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  const ok = status === 0;
  console.log(
    `${ok ? "✓" : "✗"} ${label} (${Math.round((Date.now() - start) / 1000)} s)`,
  );
  if (!ok) console.log(`${stdout}\n${stderr}`.trim());
  return ok;
});
const failed = results.filter((ok) => !ok).length;
console.log(failed ? `\n${failed} check(s) failed.` : "\nAll checks passed.");
process.exitCode = failed ? 1 : 0;
