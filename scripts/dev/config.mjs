// Shared settings for the disposable local stack. Nothing here is a secret:
// the backend only listens on loopback and holds generated demo data.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
export const manifest = JSON.parse(
  readFileSync(path.join(ROOT, "backend-compatibility.json"), "utf8"),
);
const { repository, tag, digest } = manifest.backend.image;

export const IMAGE = `${repository}:${tag}@${digest}`;
export const CONTAINER = "firefly-frontend-dev";
// PostgreSQL, because SQLite returns whole amounts as integers and Firefly
// then fails to update savings goals.
export const DB_IMAGE = "postgres:15-alpine";
export const DB_CONTAINER = "firefly-frontend-dev-postgres";
export const NETWORK = "firefly-frontend-dev";
export const VOLUME = "firefly-frontend-dev-postgres";
export const LABEL = "dev.firefly-frontend.disposable=true";
export const BACKEND_PORT = Number(process.env.DEV_BACKEND_PORT ?? 8099);
export const FRONTEND_PORT = Number(process.env.DEV_FRONTEND_PORT ?? 3000);
export const BACKEND_URL = `http://127.0.0.1:${BACKEND_PORT}`;
export const FRONTEND_URL = `http://127.0.0.1:${FRONTEND_PORT}`;
export const API_URL = `${BACKEND_URL}/api/v1`;
export const EMAIL = "demo@example.com";
export const PASSWORD = "demo-password-local-only";

export const DATA_DIR = path.join(ROOT, ".data", "dev");
export const STATE_FILE = path.join(DATA_DIR, "stack.json");

export function readState() {
  return existsSync(STATE_FILE)
    ? JSON.parse(readFileSync(STATE_FILE, "utf8"))
    : {};
}

export function writeState(patch) {
  mkdirSync(DATA_DIR, { recursive: true });
  const next = { ...readState(), ...patch };
  writeFileSync(STATE_FILE, `${JSON.stringify(next, null, 2)}\n`, {
    mode: 0o600,
  });
  return next;
}

export function requireToken() {
  const { token } = readState();
  if (!token) {
    console.error("No dev stack token found. Run `npm run stack:up` first.");
    process.exit(1);
  }
  return token;
}

export function frontendEnv(extra = {}) {
  return {
    ...process.env,
    FRONTEND_PUBLIC_URL: FRONTEND_URL,
    BACKEND_PUBLIC_URL: BACKEND_URL,
    BACKEND_INTERNAL_API_URL: API_URL,
    FRONTEND_DATA_DIR: path.join(DATA_DIR, "frontend"),
    SESSION_SECRET: "local-dev-stack-session-secret-not-for-production",
    AI_ASSISTANT_ENABLED: process.env.AI_ASSISTANT_ENABLED ?? "true",
    NEXT_TELEMETRY_DISABLED: "1",
    ...extra,
  };
}
