// Drives the app on an Android emulator or phone through adb, by what is on
// the screen: labels and texts, the same things a screen reader uses.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

export const PACKAGE = "app.firefly.phone";
export const SERIAL = process.env.ANDROID_SERIAL ?? "emulator-5580";

export const adb = (...args) =>
  execFileSync("adb", ["-s", SERIAL, ...args], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
export const shell = (command) => adb("shell", command);
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const decode = (text) =>
  text
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replaceAll("&amp;", "&");

/** Everything on the screen with a text or a label. */
export function nodes() {
  let xml = "";
  try {
    xml = shell(
      "rm -f /data/local/tmp/ui.xml; uiautomator dump /data/local/tmp/ui.xml >/dev/null 2>&1; cat /data/local/tmp/ui.xml",
    );
  } catch {
    return [];
  }
  return [...xml.matchAll(/<node ([^>]*)>/g)].map(([, raw]) => {
    const at = Object.fromEntries(
      [...raw.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key, value]) => [
        key,
        decode(value),
      ]),
    );
    const [x1, y1, x2, y2] = (at.bounds?.match(/-?\d+/g) ?? []).map(Number);
    return {
      text: at.text ?? "",
      label: at["content-desc"] ?? "",
      type: at.class ?? "",
      hidden: at.password === "true",
      clickable: at.clickable === "true",
      checked: at.checked === "true",
      selected: at.selected === "true",
      x: (x1 + x2) / 2,
      y: (y1 + y2) / 2,
      box: [x1, y1, x2, y2],
    };
  });
}

const fits = (value, wanted) =>
  wanted instanceof RegExp ? wanted.test(value) : value === wanted;

export function find(wanted, list = nodes(), nth = 0) {
  const hits = list.filter(
    (node) => fits(node.label, wanted) || fits(node.text, wanted),
  );
  const real = hits.filter((node) => node.box[3] > node.box[1]);
  return nth < 0 ? real.at(nth) : real[nth];
}

export async function see(wanted, { timeout = 15_000, nth = 0 } = {}) {
  const end = Date.now() + timeout;
  for (;;) {
    const list = nodes();
    const hit = find(wanted, list, nth);
    if (hit) return hit;
    if (Date.now() > end)
      throw new Error(
        `Not on the screen: ${wanted}\nThere is: ${list
          .map((node) => node.label || node.text)
          .filter(Boolean)
          .join(" | ")
          .slice(0, 1500)}`,
      );
    await sleep(250);
  }
}

export async function gone(wanted, timeout = 10_000) {
  const end = Date.now() + timeout;
  while (find(wanted)) {
    if (Date.now() > end) throw new Error(`Still on the screen: ${wanted}`);
    await sleep(300);
  }
}

export async function tap(wanted, options) {
  const node = await see(wanted, options);
  shell(`input tap ${Math.round(node.x)} ${Math.round(node.y)}`);
  await sleep(options?.wait ?? 350);
  return node;
}

export async function swipe(wanted, by, options) {
  const node = await see(wanted, options);
  const from = by > 0 ? 200 : 900;
  shell(
    `input swipe ${from} ${Math.round(node.y)} ${from + by} ${Math.round(node.y)} 250`,
  );
  await sleep(500);
}

export function scroll(by = 900) {
  shell(
    `input swipe 540 ${by > 0 ? 1500 : 700} 540 ${(by > 0 ? 1500 : 700) - by} 300`,
  );
}

/** Scrolls down until it is there. */
export async function reach(wanted, tries = 8) {
  for (let count = 0; count < tries; count += 1) {
    const hit = find(wanted);
    if (hit && hit.y < 2150) return hit;
    scroll();
    await sleep(500);
  }
  return see(wanted, { timeout: 2000 });
}

/** In pieces: adb drops letters from one long text. */
export function type(text) {
  for (const part of text.match(/.{1,80}/gs) ?? [])
    shell(
      `input text '${part.replaceAll(" ", "%s").replaceAll("'", "'\\''")}'`,
    );
}

const fieldFor = (label) =>
  nodes().find(
    (node) =>
      node.type.endsWith("EditText") &&
      (node.label === label || node.label.startsWith(`${label}. `)),
  );

/** Puts the text in the field with this label, in place of what is there. */
export async function fill(label, text) {
  const end = Date.now() + 20_000;
  while (Date.now() < end) {
    const field = fieldFor(label);
    if (!field) {
      await sleep(250);
      continue;
    }
    // An empty field may give its example text here.
    if (field.text === text) return;
    shell(`input tap ${Math.round(field.x)} ${Math.round(field.y)}`);
    await sleep(300);
    if (field.text)
      shell(
        `input keyevent MOVE_END; input keyevent ${"DEL ".repeat(field.text.length)}`,
      );
    type(text);
    await sleep(200);
    // Android does not say what is in a hidden field.
    if (field.hidden) return;
  }
  throw new Error(`Could not type in: ${label}`);
}

/** Closes the keyboard, and only the keyboard. */
export async function closeKeyboard() {
  if (
    /mInputShown=true/.test(shell("dumpsys input_method | grep mInputShown"))
  ) {
    await back();
    // The page moves back down after the keyboard has gone.
    await sleep(500);
  }
}

/** Opens a page of the app by its address. */
export async function open(path) {
  shell(
    `am start -W -a android.intent.action.VIEW -d 'fireflyphone://${path}' ${PACKAGE} >/dev/null`,
  );
  await sleep(700);
}

export const back = async () => {
  shell("input keyevent BACK");
  await sleep(500);
};

export function shot(path) {
  writeFileSync(
    path,
    execFileSync("adb", ["-s", SERIAL, "exec-out", "screencap", "-p"], {
      maxBuffer: 64 * 1024 * 1024,
    }),
  );
}
