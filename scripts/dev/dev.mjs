// One command for local work: backend + demo data + Next dev server.
//   npm run dev:stack
import { spawn } from "node:child_process";
import {
  FRONTEND_PORT,
  FRONTEND_URL,
  ROOT,
  frontendEnv,
  requireToken,
} from "./config.mjs";
import { seed } from "./seed.mjs";
import { up } from "./stack.mjs";

await up();
await seed();
console.log(
  `\nOpen ${FRONTEND_URL} and connect with this demo token:\n\n${requireToken()}\n`,
);
const child = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "dev",
    "--hostname",
    "127.0.0.1",
    "--port",
    String(FRONTEND_PORT),
  ],
  { cwd: ROOT, stdio: "inherit", env: frontendEnv() },
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 0));
