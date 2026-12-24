// Walks through the app on an Android emulator against the demo Firefly III.
//
//   node scripts/device-test.mjs              every walk
//   node scripts/device-test.mjs add budget   only these
//
// Needs: `npm run stack:up` in the web project, an emulator (ANDROID_SERIAL)
// and the app on it. Pictures go to test-results/. Everything it makes has a
// name with "ZZ" and is removed again, also when a walk fails.
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { EMAIL, PASSWORD } from "../../scripts/dev/config.mjs";
import * as d from "./device.mjs";

const PORT = 8099;
const SERVER = `http://127.0.0.1:${PORT}`;
const out = fileURLToPath(new URL("../test-results/", import.meta.url));
const stack = fileURLToPath(
  new URL("../../scripts/dev/stack.mjs", import.meta.url),
);
const token = execFileSync("node", [stack, "token"], {
  encoding: "utf8",
}).trim();
mkdirSync(out, { recursive: true });

async function call(path, method = "GET", body) {
  const response = await fetch(`${SERVER}/api/v1/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status}`);
  return response.status === 204 ? null : response.json();
}

const ours = (name) => /^ZZ/.test(name ?? "");
async function sweep() {
  for (const [path, nameOf] of [
    ["recurrences", (item) => item.title],
    ["rules", (item) => item.title],
    ["piggy-banks", (item) => item.name],
    ["bills", (item) => item.name],
    ["budgets", (item) => item.name],
    ["categories", (item) => item.name],
    ["tags", (item) => item.tag],
  ])
    for (const item of (await call(`${path}?limit=200`)).data)
      if (ours(nameOf(item.attributes)))
        await call(
          `${path}/${path === "tags" ? encodeURIComponent(item.attributes.tag) : item.id}`,
          "DELETE",
        );
  for (const group of (await call("transactions?limit=100")).data)
    if (
      group.attributes.transactions.some(
        (row) =>
          ours(row.description) ||
          ours(row.destination_name) ||
          ours(row.source_name),
      )
    )
      await call(`transactions/${group.id}`, "DELETE");
  for (const item of (await call("accounts?limit=300")).data)
    if (ours(item.attributes.name)) await call(`accounts/${item.id}`, "DELETE");
}

const shot = (name) => d.shot(`${out}${name}.png`);
const online = () => d.adb("reverse", `tcp:${PORT}`, `tcp:${PORT}`);
const offline = () => d.adb("reverse", "--remove", `tcp:${PORT}`);
const save = async () => {
  await d.closeKeyboard();
  await d.tap("Save");
  await d.gone("Save");
};
const press = async (keys) => {
  const list = d.nodes();
  for (const key of keys) {
    const { x, y } = d.find(key === "." ? "Decimal point" : key, list);
    d.shell(`input tap ${Math.round(x)} ${Math.round(y)}`);
  }
};
async function choosePayee(name) {
  await d.tap(/^Payee,/);
  await d.fill("Search or type a new name", name);
  // The last one: the first is the text field itself.
  await d.tap(new RegExp(`^(Use “)?${name}”?$`), { nth: -1 });
}
async function restart() {
  d.shell(`am force-stop ${d.PACKAGE}`);
  d.shell(`monkey -p ${d.PACKAGE} -c android.intent.category.LAUNCHER 1`);
}

const walks = {
  async signin() {
    // Firefly's own page, in the browser. Needs a client in the demo backend.
    const made = execFileSync(
      "docker",
      [
        ...["exec", "firefly-frontend-dev", "php", "artisan"],
        ...["passport:client", "--public", "--name=ZZ phone", "-n"],
        "--redirect_uri=fireflyphone://signed-in",
      ],
      { encoding: "utf8" },
    );
    const client = /Client ID\W+([\w-]{20,})/.exec(made)[1];
    // Skips Chrome's welcome pages.
    d.shell("am set-debug-app --persistent com.android.chrome");
    d.shell(
      'echo "chrome --disable-fre --no-first-run" > /data/local/tmp/chrome-command-line',
    );
    d.shell(`pm clear com.android.chrome; pm clear ${d.PACKAGE}`);
    d.shell("am set-debug-app --persistent com.android.chrome");
    await d.open("");
    await d.see("Address", { timeout: 40_000 });
    await d.tap("Browser sign-in");
    await d.fill("Address", SERVER);
    await d.fill("Client ID", client);
    await d.closeKeyboard();
    await d.tap("Sign in with the browser");
    await d.tap("Connect anyway");
    await d.see("Sign in to start your session", { timeout: 30_000 });
    const [email] = d.nodes().filter((node) => node.type.endsWith("EditText"));
    d.shell(`input tap ${Math.round(email.x)} ${Math.round(email.y)}`);
    await d.sleep(800);
    d.type(EMAIL);
    d.shell("input keyevent TAB");
    d.type(PASSWORD);
    d.shell("input keyevent ENTER");
    await d.tap("Authorize", { timeout: 20_000 });
    await d.see("Latest", { timeout: 25_000 });
  },
  async connect() {
    d.shell(`pm clear ${d.PACKAGE}`);
    // A link must not lead around the sign-in.
    await d.open("more");
    await d.see("Connect", { timeout: 40_000 });
    shot("connect");
    await d.fill("Address", SERVER);
    await d.fill("Access token", token);
    await d.closeKeyboard();
    await d.tap("Connect");
    await d.tap("Connect anyway");
    await d.see("Latest", { timeout: 25_000 });
    // Off by default, and then every picture here would be black.
    await d.open("more");
    await d.reach("Allow screenshots");
    await d.tap("Allow screenshots");
    await d.back();
    shot("today");
  },
  async add() {
    await d.open("add");
    await d.see("Save expense");
    await press("12.5");
    await choosePayee("ZZ Shop");
    await d.see("Amount €12.5");
    await d.tap("Save expense");
    await d.tap("Undo");
    await d.see("Undone");
    // Two parts.
    await d.open("add");
    await d.see("Save expense");
    await press("30");
    await choosePayee("ZZ Shop");
    await d.tap(/^More,/);
    await d.tap("Split into parts");
    await press("12");
    shot("split");
    await d.tap("Save expense");
    await d.see("Saved");
    await d.open("activity");
    await d.see(/€42\.00, ZZ Shop, Split in 2/);
  },
  async activity() {
    await call("transactions", "POST", {
      transactions: [
        {
          type: "withdrawal",
          date: new Date().toISOString().slice(0, 10),
          amount: "4.20",
          description: "ZZ coffee",
          source_name: "Everyday checking",
          destination_name: "ZZ Cafe",
        },
      ],
    });
    await d.open("activity");
    await d.see("Payee, note or amount");
    d.scroll(-900);
    await d.see(/ZZ Cafe, Choose a category/);
    await d.swipe(/ZZ Cafe, Choose/, 600);
    await d.tap("Eating out");
    await d.see(/ZZ Cafe, Eating out/);
    await d.tap("Undo");
    await d.see(/ZZ Cafe, Choose a category/);
    await d.swipe(/ZZ Cafe, Choose/, -600);
    await d.see("ZZ Cafe deleted");
    await d.gone(/ZZ Cafe, Choose/);
    await d.tap("Undo");
    await d.see(/ZZ Cafe, Choose/);
    await d.fill("Payee, note or amount", "zz caf");
    await d.gone("Marqt");
    await d.see(/ZZ Cafe, Choose/);
    shot("search");
    await d.tap("Clear search");
    await d.closeKeyboard();
  },
  async budget() {
    await d.open("plan");
    await d.open("budget/edit");
    await d.fill("Name", "ZZ budget");
    await save();
    await d.see("Plan");
    await d.tap("Budgets");
    await d.reach(/^ZZ budget/);
    await d.tap(/^ZZ budget/);
    await d.tap("Set a limit");
    await d.fill("Amount in EUR", "50");
    await d.closeKeyboard();
    await d.tap("Save limit");
    await d.see("Limit saved");
    await d.see("Change limit");
    shot("budget");
    await d.tap("Edit budget");
    await d.closeKeyboard();
    await d.reach("Delete budget");
    await d.tap("Delete budget");
    await d.tap("Delete budget", { nth: -1 });
    await d.gone("ZZ budget");
  },
  async bill() {
    await d.open("plan");
    await d.open("bill/edit");
    await d.fill("Name", "ZZ bill");
    await d.fill("Amount in EUR", "9.99");
    shot("bill-edit");
    await save();
    await d.tap("Bills");
    await d.reach(/^ZZ bill/);
    await d.tap(/^ZZ bill/);
    await d.see("Add a payment");
    shot("bill");
    await d.tap("Edit bill");
    await d.reach("Delete bill");
    await d.tap("Delete bill");
    await d.tap("Delete bill", { nth: -1 });
    await d.gone(/^ZZ bill/);
  },
  async goal() {
    await d.open("plan");
    await d.open("goal/edit");
    await d.fill("What for", "ZZ goal");
    await d.fill("How much (optional)", "100");
    await d.closeKeyboard();
    shot("goal-edit");
    await save();
    await d.tap("Goals");
    await d.reach(/^ZZ goal/);
    await d.tap(/^ZZ goal/);
    await d.tap("Add or take out money");
    await d.fill("Amount in EUR", "25");
    await d.closeKeyboard();
    await d.tap("Put aside");
    await d.gone("Put aside");
    await d.see(/^€25\.00/);
    shot("goal");
    await d.tap("Edit goal");
    await d.closeKeyboard();
    await d.reach("Delete goal");
    await d.tap("Delete goal");
    await d.tap("Delete goal", { nth: -1 });
    await d.gone(/^ZZ goal/);
  },
  async account() {
    await d.open("accounts");
    await d.open("account/edit");
    await d.fill("Name", "ZZ account");
    await d.closeKeyboard();
    shot("account-edit");
    await save();
    await d.reach(/^ZZ account/);
    await d.tap(/^ZZ account/);
    await d.see("Check statement");
    // One payment on it, then the statement that proves it.
    const account = (await call("accounts?limit=300")).data.find((item) =>
      ours(item.attributes.name),
    );
    await call("transactions", "POST", {
      transactions: [
        {
          type: "withdrawal",
          date: new Date().toISOString().slice(0, 10),
          amount: "8.00",
          description: "ZZ lunch",
          source_id: account.id,
          destination_name: "ZZ Cafe",
        },
      ],
    });
    await d.tap("Check statement");
    await d.see(/untick what is not/);
    await d.fill("Balance on the statement in EUR", "-9");
    await d.closeKeyboard();
    await d.see("€1.00 apart");
    await d.fill("Balance on the statement in EUR", "-8");
    await d.closeKeyboard();
    await d.see("It matches");
    shot("statement");
    await d.tap("Finish, 1 checked");
    await d.see("Edit account");
    await d.tap("Edit account");
    await d.closeKeyboard();
    await d.reach("Delete account");
    await d.tap("Delete account");
    await d.tap("Delete account", { nth: -1 });
    await d.gone(/^ZZ account/);
  },
  async rule() {
    await d.open("rules");
    await d.open("rule/edit");
    await d.fill("Name", "ZZ rule");
    await d.fill("Value", "zz nothing like it");
    await d.closeKeyboard();
    shot("rule-edit");
    await d.reach(/^Value, /);
    await d.tap(/^Value, /);
    await d.tap("Groceries");
    await save();
    await d.reach("ZZ rule in use");
    await d.tap("ZZ rule in use");
    await d.sleep(1500);
    const rule = (await call("rules")).data.find((item) =>
      ours(item.attributes.title),
    );
    if (rule.attributes.active || rule.attributes.triggers.length !== 1)
      throw new Error("Turning the rule off changed something else");
    shot("rules");
    await d.tap("ZZ rule");
    await d.reach("Try it on past transactions");
    await d.tap("Try it on past transactions");
    await d.see("Nothing fits this rule");
    await d.tap("Close");
    await d.reach("Delete rule");
    await d.tap("Delete rule");
    await d.tap("Delete rule", { nth: -1 });
    await d.gone("ZZ rule in use");
  },
  async recurring() {
    await d.open("recurring");
    await d.open("recurring/edit");
    await d.fill("Name", "ZZ rent");
    await d.fill("Amount in EUR", "10");
    await d.closeKeyboard();
    shot("recurring-edit");
    await d.reach(/^Payee, /);
    await d.tap(/^Payee, /);
    await d.fill("Search or type a new name", "ZZ Landlord");
    await d.tap(/ZZ Landlord/, { nth: -1 });
    await save();
    await d.reach(/^ZZ rent/);
    shot("recurring");
    await d.tap(/^ZZ rent/);
    await d.reach(/^Delete/);
    await d.tap(/^Delete/);
    await d.tap(/^Delete/, { nth: -1 });
    await d.gone(/^ZZ rent/);
  },
  async sorting() {
    await d.open("sorting");
    await d.tap("Add a category");
    await d.fill("Name", "ZZ things");
    await save();
    await d.reach("Edit ZZ things");
    shot("sorting");
    await d.tap("Edit ZZ things");
    await d.closeKeyboard();
    await d.tap("Delete");
    await d.tap("Delete", { nth: -1 });
    await d.gone("Edit ZZ things");
  },
  async look() {
    for (const page of ["insights", "files", "rules", "more"]) {
      await d.open(page);
      await d.sleep(1200);
      shot(page);
    }
    await d.tap("Hide amounts");
    await d.open("");
    await d.see("Latest");
    if (d.nodes().some((node) => /€\d/.test(node.label + node.text)))
      throw new Error("An amount is still on the screen");
    shot("hidden");
    await d.open("more");
    await d.tap("Hide amounts");
  },
  async receipt() {
    // A picture shared from another app, twice: also while the app is open.
    d.shell("mkdir -p /sdcard/Pictures");
    d.adb("push", `${out}today.png`, "/sdcard/Pictures/zz-receipt.png");
    d.shell(
      "am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Pictures/zz-receipt.png",
    );
    await d.sleep(1500);
    const id = /_id=(\d+), _display_name=zz-receipt/.exec(
      d.shell(
        "content query --uri content://media/external/images/media --projection _id:_display_name",
      ),
    )[1];
    // Also as the address of the intent, for that is what gets permission.
    const picture = `content://media/external/images/media/${id}`;
    for (const shop of ["ZZ Photo one", "ZZ Photo two"]) {
      d.shell(
        `am start -a android.intent.action.SEND -d ${picture} -t image/png --eu android.intent.extra.STREAM ${picture} --grant-read-uri-permission -n ${d.PACKAGE}/.MainActivity`,
      );
      await d.see("Photo added. Change it");
      await press("5");
      await choosePayee(shop);
      await d.tap("Save expense");
      await d.gone("Save expense");
    }
    const files = (await call("attachments")).data.filter(
      (item) => item.attributes.filename === "zz-receipt.png",
    );
    const size = statSync(`${out}today.png`).size;
    if (files.length !== 2 || files.some((f) => f.attributes.size !== size))
      throw new Error(`Files in Firefly: ${files.length}`);
    await d.open("activity");
    await d.tap(/ZZ Photo two/);
    await d.see(/zz-receipt/);
    shot("receipt");
    d.shell("rm /sdcard/Pictures/zz-receipt.png");
  },
  async offline() {
    await d.open("");
    await d.see("Latest");
    // Give it time to store the figures, then start without a connection.
    await d.sleep(3000);
    offline();
    await restart();
    await d.see("Latest", { timeout: 40_000 });
    await d.open("add");
    await d.see("Save expense");
    await press("7");
    await choosePayee("ZZ Kiosk");
    await d.tap("Save expense");
    await d.see(/Kept on this phone/);
    await restart();
    await d.see("Waiting on this phone", { timeout: 40_000 });
    await d.see("Left to spend this month");
    shot("offline");
    await d.tap("Review and send");
    await d.see(/could not be reached/);
    await d.see("Waiting on this phone");
    online();
    await d.tap("Review and send");
    await d.gone("Waiting on this phone");
    const sent = (await call("transactions?limit=20")).data.filter((group) =>
      ours(group.attributes.transactions[0].destination_name),
    );
    if (sent.length !== 1) throw new Error(`Sent ${sent.length} times`);
  },
};

if (!d.SERIAL.startsWith("emulator-")) {
  console.error("This clears the app, so it only runs on an emulator.");
  process.exit(2);
}
const asked = process.argv.slice(2);
const unknown = asked.filter((name) => !(name in walks));
if (unknown.length > 0) {
  console.error(`No such walk: ${unknown.join(", ")}`);
  console.error(`There are: ${Object.keys(walks).join(", ")}`);
  process.exit(2);
}
for (const kind of ["window", "transition", "animator"])
  d.shell(
    `settings put global ${kind === "animator" ? "animator_duration" : `${kind}_animation`}_scale 0`,
  );
online();
await sweep();
let failed = 0;
for (const name of asked.length > 0 ? asked : Object.keys(walks)) {
  const start = Date.now();
  let error;
  try {
    await walks[name]();
  } catch (caught) {
    error = caught;
    failed += 1;
    shot(`failed-${name}`);
    // Leave no sheet or keyboard open for the next walk.
    await restart();
    await d.sleep(3000);
  }
  online();
  await sweep();
  const time = `${((Date.now() - start) / 1000).toFixed(0)} s`;
  console.log(
    error ? `✗ ${name} (${time})\n  ${error.message}` : `✓ ${name} (${time})`,
  );
}
process.exit(failed > 0 ? 1 : 0);
