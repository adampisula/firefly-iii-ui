// Builds the installable Android app: dist/firefly-<version>.apk
//
//   npm run build:apk                 for phones (arm64)
//   npm run build:apk -- --emulator   also for the emulator (x86_64)
//
// The first run makes a signing key in .signing/. Android only installs an
// update that has the same key, so keep a copy of that folder somewhere safe.
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const { version } = JSON.parse(readFileSync(`${root}app.json`, "utf8")).expo;
const keys = path.join(root, ".signing");
const store = path.join(keys, "release.keystore");
const secret = path.join(keys, "password");
const alias = "firefly";

if (!existsSync(store)) {
  mkdirSync(keys, { recursive: true, mode: 0o700 });
  const password = randomBytes(24).toString("hex");
  writeFileSync(secret, password, { mode: 0o600 });
  // Read from the environment, so it never shows in the list of processes.
  execFileSync(
    "keytool",
    [
      ...["-genkeypair", "-keystore", store, "-alias", alias],
      ...["-storetype", "PKCS12", "-keyalg", "RSA", "-keysize", "3072"],
      ...["-validity", "20000", "-dname", "CN=Firefly for the phone"],
      ...["-storepass:env", "KEY_PASSWORD"],
    ],
    { env: { ...process.env, KEY_PASSWORD: password }, stdio: "inherit" },
  );
  console.log(`New signing key in ${keys}. Keep a copy of this folder.`);
}
const password = readFileSync(secret, "utf8");

const run = (command, args, options) => {
  const { status } = spawnSync(command, args, { stdio: "inherit", ...options });
  if (status !== 0) process.exit(status ?? 1);
};
const env = {
  ...process.env,
  CI: "1",
  NODE_ENV: "production",
  ANDROID_HOME: process.env.ANDROID_HOME ?? path.join(homedir(), "Android/Sdk"),
};
run("npx", ["expo", "prebuild", "--platform", "android", "--no-install"], {
  cwd: root,
  env,
});
const abis = ["arm64-v8a"];
if (process.argv.includes("--emulator")) abis.push("x86_64");
const signing = "ORG_GRADLE_PROJECT_android.injected.signing";
run(
  "./gradlew",
  [
    "app:assembleRelease",
    `-PreactNativeArchitectures=${abis.join(",")}`,
    "--console=plain",
    "-q",
  ],
  {
    cwd: path.join(root, "android"),
    env: {
      ...env,
      [`${signing}.store.file`]: store,
      [`${signing}.store.password`]: password,
      [`${signing}.key.alias`]: alias,
      [`${signing}.key.password`]: password,
    },
  },
);
const target = path.join(root, "dist", `firefly-${version}.apk`);
mkdirSync(path.dirname(target), { recursive: true });
copyFileSync(
  path.join(root, "android/app/build/outputs/apk/release/app-release.apk"),
  target,
);
console.log(
  `${target} (${(statSync(target).size / 1024 / 1024).toFixed(0)} MB, ${abis.join(" and ")})`,
);
