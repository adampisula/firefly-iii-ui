// Disposable Firefly III backend for development and end-to-end tests.
//   node scripts/dev/stack.mjs up|down|reset|status|token|logs
import { spawnSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import path from "node:path";
import {
  API_URL,
  BACKEND_PORT,
  BACKEND_URL,
  CONTAINER,
  DATA_DIR,
  DB_CONTAINER,
  DB_IMAGE,
  EMAIL,
  FRONTEND_URL,
  IMAGE,
  LABEL,
  NETWORK,
  PASSWORD,
  ROOT,
  VOLUME,
  manifest,
  readState,
  writeState,
} from "./config.mjs";

function docker(args, options = {}) {
  const result = spawnSync("docker", args, { encoding: "utf8", ...options });
  if (result.error) {
    console.error(`Docker is not available: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0 && !options.allowFailure) {
    console.error(result.stderr || result.stdout);
    process.exit(result.status ?? 1);
  }
  return result;
}

function inspect(name = CONTAINER) {
  const result = docker(["container", "inspect", name], {
    allowFailure: true,
  });
  return result.status === 0 ? JSON.parse(result.stdout)[0] : null;
}

function assertOurs(container) {
  const [key, value] = LABEL.split("=");
  if (container && container.Config.Labels?.[key] !== value) {
    console.error(
      `A container called ${container.Name.slice(1)} exists but was not created by this script. Leaving it alone.`,
    );
    process.exit(1);
  }
}

async function tokenWorks(token) {
  if (!token) return false;
  try {
    const response = await fetch(`${API_URL}/about/user`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function startDatabase() {
  const container = inspect(DB_CONTAINER);
  assertOurs(container);
  if (!container) {
    if (docker(["network", "inspect", NETWORK], { allowFailure: true }).status)
      docker(["network", "create", "--label", LABEL, NETWORK]);
    docker([
      "run",
      "-d",
      "--name",
      DB_CONTAINER,
      "--label",
      LABEL,
      "--network",
      NETWORK,
      "-v",
      `${VOLUME}:/var/lib/postgresql/data`,
      "-e",
      "POSTGRES_USER=firefly",
      "-e",
      "POSTGRES_PASSWORD=local-only",
      "-e",
      "POSTGRES_DB=firefly",
      DB_IMAGE,
    ]);
  } else if (!container.State.Running) docker(["start", DB_CONTAINER]);
  // The image restarts once while initialising: ask over TCP, not the socket.
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const ready = docker(
      ["exec", DB_CONTAINER, "pg_isready", "-h", "127.0.0.1", "-U", "firefly"],
      { allowFailure: true },
    );
    if (ready.status === 0) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  console.error("The development database did not start.");
  process.exit(1);
}

async function waitUntilReady() {
  const deadline = Date.now() + 180_000;
  process.stdout.write("Waiting for Firefly III");
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${BACKEND_URL}/login`, {
        redirect: "manual",
      });
      if (response.status < 500) {
        console.log(" ready.");
        return;
      }
    } catch {
      // Still starting.
    }
    process.stdout.write(".");
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  console.error(
    "\nFirefly III did not become ready. See `npm run stack:logs`.",
  );
  process.exit(1);
}

export async function up() {
  const container = inspect();
  assertOurs(container);
  await startDatabase();
  if (!container) {
    console.log(`Creating ${CONTAINER} from ${IMAGE}`);
    docker([
      "run",
      "-d",
      "--name",
      CONTAINER,
      "--label",
      LABEL,
      "-p",
      `127.0.0.1:${BACKEND_PORT}:8080`,
      "--network",
      NETWORK,
      "-e",
      "APP_KEY=DevOnlyDevOnlyDevOnlyDevOnly1234",
      "-e",
      `APP_URL=${BACKEND_URL}`,
      "-e",
      "SITE_OWNER=demo@example.com",
      "-e",
      "DB_CONNECTION=pgsql",
      "-e",
      `DB_HOST=${DB_CONTAINER}`,
      "-e",
      "DB_PORT=5432",
      "-e",
      "DB_DATABASE=firefly",
      "-e",
      "DB_USERNAME=firefly",
      "-e",
      "DB_PASSWORD=local-only",
      "-e",
      "MAIL_MAILER=log",
      "-e",
      "ALLOW_WEBHOOKS=true",
      "-e",
      "ENABLE_EXTERNAL_RATES=false",
      IMAGE,
    ]);
  } else if (!container.State.Running) {
    docker(["start", CONTAINER]);
  }
  await waitUntilReady();

  if (!(await tokenWorks(readState().token))) {
    const provision = docker(
      [
        "exec",
        "-i",
        "-e",
        `DEV_EMAIL=${EMAIL}`,
        "-e",
        `DEV_PASSWORD=${PASSWORD}`,
        CONTAINER,
        "php",
      ],
      { input: readFileSync(path.join(ROOT, "scripts/dev/provision.php")) },
    );
    const token = /TOKEN:(\S+)/.exec(provision.stdout)?.[1];
    if (!token) {
      console.error("Could not create a token:\n", provision.stdout);
      process.exit(1);
    }
    writeState({ token });
  }
  const about = await fetch(`${API_URL}/about`, {
    headers: {
      Authorization: `Bearer ${readState().token}`,
      Accept: "application/json",
    },
  }).then((response) => response.json());
  if (about.data?.version !== manifest.backend.supportedVersion) {
    console.error(`Unexpected backend version ${about.data?.version}.`);
    process.exit(1);
  }
  console.log(`Firefly III ${about.data.version} is running at ${BACKEND_URL}`);
}

export function down() {
  const container = inspect();
  assertOurs(container);
  if (container) docker(["rm", "-f", CONTAINER]);
  const database = inspect(DB_CONTAINER);
  assertOurs(database);
  if (database) docker(["rm", "-f", DB_CONTAINER]);
  console.log("Backend stopped. Demo data is kept; use stack:wipe to wipe it.");
}

export function wipe() {
  down();
  docker(["volume", "rm", "-f", VOLUME]);
  docker(["network", "rm", NETWORK], { allowFailure: true });
  rmSync(DATA_DIR, { recursive: true, force: true });
}

async function status() {
  const container = inspect();
  console.log(`Backend   ${container?.State.Status ?? "not created"}`);
  console.log(`URL       ${BACKEND_URL}  (${EMAIL} / ${PASSWORD})`);
  console.log(
    `Token     ${(await tokenWorks(readState().token)) ? "valid" : "missing or invalid"}`,
  );
  console.log(`Seeded    ${readState().seededAt ?? "no"}`);
  console.log(`Frontend  ${FRONTEND_URL}`);
}

if (process.argv[1]?.endsWith("stack.mjs")) {
  const command = process.argv[2] ?? "status";
  if (command === "up") await up();
  else if (command === "down") down();
  else if (command === "wipe") wipe();
  else if (command === "status") await status();
  else if (command === "token") console.log(readState().token ?? "");
  else if (command === "logs")
    docker(["logs", "--tail", "200", CONTAINER], { stdio: "inherit" });
  else {
    console.error("Usage: stack.mjs up|down|wipe|status|token|logs");
    process.exit(1);
  }
}
