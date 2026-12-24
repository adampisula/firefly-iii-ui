// Writes the phone screens in ./project as Design canvas artboards.
// Run: node docs/mobile/design/build.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const out = fileURLToPath(new URL("./project/", import.meta.url));
mkdirSync(out, { recursive: true });

const DARK = {
  bg: "#0b110e",
  card: "#151d19",
  raised: "#1e2923",
  line: "#2a3731",
  ink: "#f3f7f5",
  muted: "#a3b5ac",
  accent: "#6ee0a1",
  on: "#07140d",
  warn: "#f0c062",
  bad: "#ff9b85",
  wash: "#17372a",
};
const LIGHT = {
  bg: "#f3f6f4",
  card: "#ffffff",
  raised: "#e9efec",
  line: "#dbe3df",
  ink: "#0a0f0d",
  muted: "#53635b",
  accent: "#137a50",
  on: "#ffffff",
  warn: "#855600",
  bad: "#b3402b",
  wash: "#d8efe3",
};
let c = DARK;

const PATHS = {
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  list: "M7 4v16M7 20l-3-3M7 4l3 3M17 4v16M17 4l3 3M17 20l-3-3",
  plus: "M12 5v14M5 12h14",
  plan: "M12 3v9h9A9 9 0 1 1 12 3zM16 3.6A9 9 0 0 1 20.4 8",
  wallet: "M4 7h15a1 1 0 0 1 1 1v11H5a1 1 0 0 1-1-1zM4 7l11-3v3M16 13h1",
  search: "M11 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM16 16l4 4",
  back: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  down: "M5 9l7 7 7-7",
  close: "M6 6l12 12M18 6L6 18",
  cart: "M4 5h2l2 10h9l2-7H7M9 19h.1M16 19h.1",
  cup: "M5 8h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 9h2a2 2 0 0 1 0 5h-2",
  train: "M7 4h10v12H7zM7 11h10M9 20l1-4M15 20l-1-4",
  swap: "M5 8h13l-3-3M19 16H6l3 3",
  in: "M12 5v13M7 13l5 5 5-5",
  book: "M5 5h6a1 1 0 0 1 1 1v13a2 2 0 0 0-2-1H5zM19 5h-6a1 1 0 0 0-1 1v13a2 2 0 0 1 2-1h5z",
  house: "M4 11l8-7 8 7v9H4z",
  star: "M12 4l2.4 5 5.6.8-4 4 1 5.6-5-2.7-5 2.7 1-5.6-4-4 5.6-.8z",
  bolt: "M13 3L6 13h5l-1 8 7-10h-5z",
  music: "M9 18V6l10-2v12M6 18h3M16 16h3",
  check: "M5 12l5 5 9-10",
  chart: "M5 20V11M12 20V4M19 20v-6",
  tag: "M4 4h8l8 8-8 8-8-8zM8 8h.1",
  rule: "M5 6h14M5 12h9M5 18h6M18 14v6M15 17h6",
  repeat:
    "M5 12a7 7 0 0 1 12-5l2 2M19 5v4h-4M19 12a7 7 0 0 1-12 5l-2-2M5 19v-4h4",
  gear: "M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2 2M16.4 16.4l2 2M18.4 5.6l-2 2M7.6 16.4l-2 2",
  clip: "M8 12l6-6a3 3 0 0 1 4 4l-8 8a5 5 0 0 1-7-7l7-7",
  bike: "M6 13a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM18 13a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM6 17l4-8h5l3 8M9 9H7",
  sun: "M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12 3v1M12 20v1M3 12h1M20 12h1",
  shield: "M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z",
  lock: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3",
  cloud: "M7 18a4 4 0 0 1 0-8 5 5 0 0 1 10 1 3.5 3.5 0 0 1 0 7zM4 4l16 16",
  dots: "M6 12h.1M12 12h.1M18 12h.1",
  del: "M9 6h11v12H9l-5-6zM12 10l4 4M16 10l-4 4",
  cal: "M5 6h14v14H5zM5 10h14M9 4v3M15 4v3",
  face: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M9 10v1M15 10v1M9 15c2 1.5 4 1.5 6 0",
};
const ic = (n, s = 22, col = "currentColor") =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"><path d="${PATHS[n]}"></path></svg>`;
const btn = (inner, css = "", label = "") =>
  `<button type="button"${label ? ` aria-label="${label}"` : ""} style="font: inherit; color: inherit; border: 0; background: none; padding: 0; min-height: 44px; min-width: 44px; display: flex; align-items: center; justify-content: center; gap: 8px; ${css}">${inner}</button>`;
const col = (inner, gap = 12, css = "") =>
  `<div style="display: flex; flex-direction: column; gap: ${gap}px; ${css}">${inner}</div>`;
const row = (inner, css = "") =>
  `<div style="display: flex; align-items: center; gap: 12px; ${css}">${inner}</div>`;
const t = (s, size = 15, css = "") =>
  `<div style="font-size: ${size}px; ${css}">${s}</div>`;
const mu = (s, size = 13, css = "") => t(s, size, `color: ${c.muted}; ${css}`);
const card = (inner, css = "") =>
  `<div style="background: ${c.card}; border-radius: 20px; padding: 16px; ${css}">${inner}</div>`;
const bar = (pct, tone = c.accent, h = 6) =>
  `<div style="height: ${h}px; border-radius: 99px; background: ${c.raised}; overflow: hidden"><div style="width: ${Math.min(pct, 100)}%; height: 100%; border-radius: 99px; background: ${tone}"></div></div>`;
const chip = (s, on = false) =>
  btn(
    s,
    `padding: 0 14px; border-radius: 99px; font-size: 14px; font-weight: 600; white-space: nowrap; background: ${on ? c.accent : c.card}; color: ${on ? c.on : c.ink}`,
  );
const dot = (name, tone = c.muted) =>
  `<div style="width: 40px; height: 40px; border-radius: 13px; background: ${c.raised}; color: ${tone}; display: flex; align-items: center; justify-content: center; flex: none">${ic(name, 20)}</div>`;
const item = (icon, a, b, amt, o = {}) =>
  row(
    `${dot(icon, o.tone)}<div style="flex: 1; min-width: 0">${t(a, 16, "font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis")}${mu(b, 13, o.warn ? `color: ${c.warn}` : "")}</div><div style="text-align: right">${t(amt, 16, `font-weight: 600; ${o.good ? `color: ${c.accent}` : ""}`)}${o.sub ? mu(o.sub, 13) : ""}</div>`,
    "min-height: 56px",
  );
const head = (title, right = "") =>
  row(
    `<h1 style="margin: 0; flex: 1; font-size: 30px; line-height: 1.1; font-weight: 700; letter-spacing: -0.02em">${title}</h1>${right}`,
    "min-height: 48px",
  );
const sub = (title, right = "") =>
  row(
    `${btn(ic("back"), "margin-left: -12px", "Back")}<h1 style="margin: 0; flex: 1; font-size: 18px; font-weight: 700; text-align: center">${title}</h1>${right || '<div style="width: 44px"></div>'}`,
    "min-height: 48px; gap: 0",
  );
const sect = (title, right = "") =>
  row(
    `<h2 style="margin: 0; flex: 1; font-size: 17px; font-weight: 700">${title}</h2>${right ? btn(right, `font-size: 14px; font-weight: 600; color: ${c.accent}`) : ""}`,
    `min-height: ${right ? 44 : 28}px`,
  );
const primary = (s, css = "") =>
  btn(
    s,
    `width: 100%; min-height: 54px; border-radius: 17px; background: ${c.accent}; color: ${c.on}; font-size: 17px; font-weight: 700; ${css}`,
  );
const plain = (s, css = "") =>
  btn(
    s,
    `width: 100%; min-height: 50px; border-radius: 16px; background: ${c.raised}; font-size: 16px; font-weight: 600; ${css}`,
  );
const month = () =>
  btn(
    `December ${ic("down", 16)}`,
    `padding: 0 14px; border-radius: 99px; background: ${c.card}; font-size: 14px; font-weight: 600`,
  );
const seg = (names, on) =>
  `<div style="display: grid; grid-template-columns: repeat(${names.length}, minmax(0, 1fr)); gap: 4px; padding: 4px; border-radius: 16px; background: ${c.card}">${names.map((n) => btn(n, `border-radius: 12px; font-size: 14px; font-weight: 600; ${n === on ? `background: ${c.raised}` : `color: ${c.muted}`}`)).join("")}</div>`;
const tabs = (on) =>
  `<nav aria-label="Main" style="position: absolute; left: 0; right: 0; bottom: 0; padding: 8px 12px 26px; background: ${c.bg}; border-top: 1px solid ${c.line}; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); align-items: center">${[
    ["home", "Today"],
    ["list", "Activity"],
    ["plus", ""],
    ["plan", "Plan"],
    ["wallet", "Accounts"],
  ]
    .map(([i, n]) =>
      n
        ? btn(
            `${ic(i, 23)}<span>${n}</span>`,
            `flex-direction: column; gap: 3px; font-size: 12px; font-weight: 600; min-height: 50px; color: ${n === on ? c.accent : c.muted}`,
          )
        : btn(
            ic("plus", 26),
            `width: 56px; height: 50px; margin: 0 auto; border-radius: 18px; background: ${c.accent}; color: ${c.on}`,
            "Add transaction",
          ),
    )
    .join("")}</nav>`;

const boards = {};
const order = [];
const screen = (
  file,
  title,
  body,
  { tab, x = 0, y = 0, script = "", pad = "44px 18px 20px" } = {},
) => {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Urbanist:wght@400;500;600;700&amp;display=swap">
<style>
body{margin:0}
a{color:${c.accent}}a:hover{color:${c.ink}}
</style>
</helmet>
<div style="position: relative; width: 390px; height: 844px; box-sizing: border-box; overflow: hidden; background: ${c.bg}; color: ${c.ink}; font-family: Urbanist, system-ui, sans-serif; font-size: 15px; line-height: 1.35; font-variant-numeric: tabular-nums; padding: ${pad}">
${body}
${tab ? tabs(tab) : ""}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":390,"height":844}}'>
class Component extends DCLogic {
${script || "renderVals() { return {}; }"}
}
</script>
</body>
</html>
`;
  writeFileSync(`${out}${file}.dc.html`, html);
  boards[`${file}.dc.html`] = {
    x: x * 470,
    y: y * 1200,
    w: 390,
    h: 844,
    title,
    radius: 44,
    ...(script ? { is_interactive: true } : {}),
  };
  order.push(`${file}.dc.html`);
};

const today = () =>
  col(
    head(
      "Today",
      btn(
        ic("search"),
        `border-radius: 99px; background: ${c.card}`,
        "Search",
      ) +
        btn(
          "A",
          `border-radius: 99px; background: ${c.raised}; font-weight: 700`,
          "Settings and tools",
        ),
    ) +
      card(
        mu("Left to spend this month", 14) +
          t(
            "€219.00",
            46,
            "font-weight: 700; letter-spacing: -0.03em; line-height: 1.1; margin: 4px 0 2px",
          ) +
          t(
            "€27.38 a day until 31 December",
            15,
            `color: ${c.accent}; font-weight: 600; margin-bottom: 16px`,
          ) +
          bar(79, c.accent, 10) +
          row(
            mu("€831.00 spent") +
              mu("€1,050.00 budgeted", 13, "margin-left: auto"),
            "margin-top: 10px",
          ),
        "padding: 20px",
      ) +
      sect("Needs you") +
      card(
        col(
          item("book", "Bookshop", "No category yet", "€18.90", {
            warn: true,
          }) +
            item(
              "cup",
              "Eating out",
              "€6.50 over its limit",
              ic("right", 20, c.muted),
              { warn: true },
            ),
          6,
        ),
        "padding: 8px 14px",
      ) +
      sect("Latest", "See all") +
      card(
        col(
          item("cart", "Fresh Market", "Groceries · Checking", "−€38.20") +
            item("cup", "Coffee corner", "Eating out · Visa", "−€4.60") +
            item("train", "Rail ticket", "Transport · Checking", "−€24.00", {
              sub: "Yesterday",
            }),
          4,
        ),
        "padding: 8px 14px",
      ),
    12,
  );

screen("Main", "Today", today(), { tab: "Today", x: 0 });

screen(
  "Activity",
  "Activity",
  col(
    head("Activity", month()) +
      row(
        ic("search", 20, c.muted) + mu("Payee, note or amount", 16),
        `height: 48px; padding: 0 16px; border-radius: 16px; background: ${c.card}`,
      ) +
      `<div style="display: flex; gap: 8px">${chip("All", true)}${chip("Out")}${chip("In")}${chip("To sort · 1")}</div>` +
      [
        [
          "Today",
          "−€42.80",
          item("cart", "Fresh Market", "Groceries · Checking", "−€38.20") +
            item("cup", "Coffee corner", "Eating out · Visa", "−€4.60"),
        ],
        [
          "Wednesday 23",
          "−€24.00",
          item("train", "Rail ticket", "Transport · Checking", "−€24.00") +
            item("swap", "To Savings", "Transfer from Checking", "€300.00"),
        ],
        [
          "Tuesday 22",
          "+€3,401.10",
          item("in", "Northwind Studio", "Salary · Checking", "+€3,420.00", {
            good: true,
          }) +
            item("book", "Bookshop", "Choose a category", "−€18.90", {
              warn: true,
            }),
        ],
      ]
        .map(([d, s, i]) =>
          col(
            row(t(d, 14, "font-weight: 700; flex: 1") + mu(s, 14)) +
              card(col(i, 2), "padding: 4px 14px"),
            6,
          ),
        )
        .join(""),
    12,
  ),
  { tab: "Activity", x: 1 },
);

// The add screen works: type an amount, switch kind, choose a category.
const key = (k) =>
  `<button type="button" onClick="{{ ${k.fn} }}" aria-label="${k.label}" style="font: inherit; font-size: 27px; font-weight: 600; color: ${c.ink}; border: 0; border-radius: 18px; background: ${c.card}; height: 56px; display: flex; align-items: center; justify-content: center">${k.show}</button>`;
const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9"]
  .map((n) => ({ fn: `k${n}`, label: n, show: n }))
  .concat([
    { fn: "kdot", label: "Decimal point", show: "." },
    { fn: "k0", label: "0", show: "0" },
    { fn: "kdel", label: "Delete", show: ic("del", 25) },
  ]);
const loopBtn = (list) =>
  `<sc-for list="{{ ${list} }}" as="o" hint-placeholder-count="3"><button type="button" onClick="{{ o.pick }}" aria-pressed="{{ o.on }}" style="font: inherit; font-size: 15px; font-weight: 600; border: 0; white-space: nowrap; min-height: 44px; padding: 0 15px; border-radius: 99px; background: {{ o.bg }}; color: {{ o.fg }}">{{ o.name }}</button></sc-for>`;
const field = (i, k, v) =>
  row(
    ic(i, 20, c.muted) +
      mu(k, 15, "width: 78px") +
      t(v, 16, "font-weight: 600; flex: 1") +
      ic("right", 18, c.muted),
    `min-height: 46px`,
  );
screen(
  "Add",
  "Add transaction",
  col(
    row(
      btn(ic("close"), "margin-left: -12px", "Close") +
        `<h1 style="margin: 0; flex: 1; text-align: center; font-size: 18px; font-weight: 700">New transaction</h1>` +
        btn(ic("clip"), "margin-right: -10px", "Attach a photo"),
      "min-height: 44px",
    ) +
      `<div style="display: flex; justify-content: center; gap: 8px">${loopBtn("kinds")}</div>` +
      `<div aria-live="polite" style="text-align: center; font-size: 60px; line-height: 1.1; font-weight: 700; letter-spacing: -0.03em">€{{ amount }}</div>` +
      card(
        col(
          field("cart", "Payee", "Fresh Market") +
            field("wallet", "Account", "Checking") +
            field("cal", "Date", "Today, 24 December"),
          0,
        ),
        "padding: 6px 16px",
      ) +
      mu("Category, usual for Fresh Market first", 13) +
      `<div style="display: flex; gap: 8px; overflow: hidden">${loopBtn("cats")}</div>` +
      `<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px">${keys.map(key).join("")}</div>` +
      `<button type="button" onClick="{{ save }}" style="font: inherit; width: 100%; min-height: 54px; border: 0; border-radius: 17px; background: ${c.accent}; color: ${c.on}; font-size: 17px; font-weight: 700">{{ saveLabel }}</button>`,
    11,
  ),
  {
    x: 2,
    pad: "44px 18px 14px",
    script: `state = { amount: '38.20', kind: 'Expense', cat: 'Groceries', saved: false };
press(k) {
  this.setState((s) => {
    let a = s.saved ? '0' : s.amount;
    if (k === 'del') a = a.length > 1 ? a.slice(0, -1) : '0';
    else if (k === '.') a = a.includes('.') ? a : a + '.';
    else if (/\\.\\d\\d$/.test(a) || a.length > 8) return { saved: false };
    else a = a === '0' ? k : a + k;
    return { amount: a, saved: false };
  });
}
options(names, field) {
  return names.map((name) => {
    const on = this.state[field] === name;
    return { name, on, bg: on ? '${c.accent}' : '${c.card}', fg: on ? '${c.on}' : '${c.ink}', pick: () => this.setState({ [field]: name, saved: false }) };
  });
}
renderVals() {
  const v = { amount: this.state.amount, kinds: this.options(['Expense', 'Income', 'Transfer'], 'kind'), cats: this.options(['Groceries', 'Household', 'Eating out', 'Fun'], 'cat'), save: () => this.setState({ saved: true }), saveLabel: this.state.saved ? 'Saved' : 'Save ' + this.state.kind.toLowerCase(), kdot: () => this.press('.'), kdel: () => this.press('del') };
  for (let n = 0; n < 10; n++) v['k' + n] = () => this.press(String(n));
  return v;
}`,
  },
);

const line = (k, v) =>
  row(
    mu(k, 15, "flex: 1") + t(v, 16, "font-weight: 600"),
    `min-height: 46px; border-top: 1px solid ${c.line}`,
  );
screen(
  "Transaction",
  "Transaction",
  col(
    sub(
      "Transaction",
      btn("Edit", `font-size: 16px; font-weight: 700; color: ${c.accent}`),
    ) +
      col(
        `<div style="display: flex; justify-content: center">${dot("cart", c.accent)}</div>` +
          t("Fresh Market", 18, "font-weight: 600; text-align: center") +
          t(
            "−€38.20",
            44,
            "font-weight: 700; letter-spacing: -0.03em; line-height: 1.1; text-align: center",
          ) +
          mu("Thursday 24 December", 15, "text-align: center"),
        6,
        "margin: 6px 0 8px",
      ) +
      card(
        line("Paid from", "Checking").replace(
          `border-top: 1px solid ${c.line}`,
          "",
        ) +
          line("Category", "Groceries") +
          line("Budget", "Groceries") +
          line("Tags", "weekly shop") +
          line("Receipt", "1 photo"),
        "padding: 4px 16px",
      ) +
      card(
        row(
          ic("rule", 22, c.accent) +
            `<div style="flex: 1">${t("Always use Groceries for Fresh Market", 15, "font-weight: 600")}${mu("Makes a rule for new transactions")}</div>` +
            ic("right", 18, c.muted),
        ),
      ) +
      card(
        row(
          ic("plan", 22, c.accent) +
            `<div style="flex: 1">${t("€87.70 left in Groceries", 15, "font-weight: 600; margin-bottom: 8px")}${bar(82)}</div>`,
        ),
      ) +
      `<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px">${plain("Add again")}${plain("Split")}</div>` +
      btn(
        "Delete transaction",
        `width: 100%; color: ${c.bad}; font-size: 16px; font-weight: 600`,
      ),
    12,
  ),
  { x: 3 },
);

const budget = (i, n, s, l, left, over) =>
  col(
    row(
      ic(i, 20, c.muted) +
        t(n, 16, "font-weight: 600; flex: 1") +
        t(left, 16, `font-weight: 700; ${over ? `color: ${c.bad}` : ""}`),
    ) +
      bar((s / l) * 100, over ? c.bad : c.accent) +
      mu(`€${s.toFixed(2)} of €${l.toFixed(2)}`),
    7,
    "padding: 11px 0",
  );
screen(
  "Budgets",
  "Plan: budgets",
  col(
    head("Plan", month()) +
      seg(["Budgets", "Bills", "Goals"], "Budgets") +
      card(
        row(
          `<div style="flex: 1">${mu("Left of €1,050.00", 14)}${t("€219.00", 36, "font-weight: 700; letter-spacing: -0.03em; line-height: 1.15")}</div><div style="text-align: right">${mu("8 days to go", 14)}${t("€27.38 a day", 16, "font-weight: 600")}</div>`,
        ),
        "padding: 16px 18px",
      ) +
      card(
        budget("cup", "Eating out", 186.5, 180, "€6.50 over", true) +
          budget("cart", "Groceries", 412.3, 500, "€87.70 left") +
          budget("star", "Fun", 95.8, 150, "€54.20 left") +
          budget("train", "Transport", 74, 120, "€46.00 left") +
          budget("house", "Household", 62.4, 100, "€37.60 left"),
        "padding: 4px 16px",
      ),
    12,
  ),
  { tab: "Plan", y: 1, x: 0 },
);

screen(
  "Bills",
  "Plan: bills",
  col(
    head("Plan", month()) +
      seg(["Budgets", "Bills", "Goals"], "Bills") +
      card(
        mu("Still to pay this month", 14) +
          t(
            "€39.99",
            36,
            "font-weight: 700; letter-spacing: -0.03em; line-height: 1.15; margin-bottom: 12px",
          ) +
          bar(96, c.accent, 8) +
          mu("€968.30 of €1,008.29 paid", 13, "margin-top: 8px"),
        "padding: 18px",
      ) +
      sect("Coming up") +
      card(
        item("music", "Music", "Sunday 27, in 3 days", "€10.99") +
          item("bolt", "Gym", "Tuesday 29, in 5 days", "€29.00"),
        "padding: 6px 14px",
      ) +
      sect("Paid") +
      card(
        item("house", "Rent", "1 December", "€850.00") +
          item("bolt", "Electricity", "12 December", "€78.40") +
          item("cloud", "Internet", "15 December", "€39.90"),
        "padding: 6px 14px",
      ),
    12,
  ),
  { tab: "Plan", y: 1, x: 1 },
);

const goal = (i, n, a, b, note) =>
  card(
    row(
      dot(i, c.accent) +
        `<div style="flex: 1">${t(n, 17, "font-weight: 700")}${mu(note)}</div>` +
        t(`${Math.round((a / b) * 100)}%`, 20, "font-weight: 700"),
    ) +
      `<div style="margin: 14px 0 8px">${bar((a / b) * 100, c.accent, 8)}</div>` +
      row(
        mu(
          `€${a.toLocaleString("en")} of €${b.toLocaleString("en")}`,
          14,
          "flex: 1",
        ) +
          btn(
            "Add money",
            `padding: 0 14px; border-radius: 99px; background: ${c.raised}; font-size: 14px; font-weight: 600`,
          ),
      ),
    "padding: 16px 16px 10px",
  );
screen(
  "Goals",
  "Plan: goals",
  col(
    head("Plan") +
      seg(["Budgets", "Bills", "Goals"], "Goals") +
      row(
        `<div style="flex: 1">${mu("Set aside", 14)}${t("€7,770", 28, "font-weight: 700")}</div><div style="flex: 1">${mu("Free in Savings", 14)}${t("€4,710", 28, "font-weight: 700")}</div>`,
        "padding: 4px 4px",
      ) +
      goal(
        "sun",
        "Summer trip",
        1450,
        2000,
        "€92 a month to reach it by June",
      ) +
      goal("shield", "Emergency fund", 6000, 9000, "No target date") +
      goal("bike", "New bike", 320, 800, "No target date"),
    12,
  ),
  { tab: "Plan", y: 1, x: 2 },
);

const months = [
  ["Jul", 1980],
  ["Aug", 2410],
  ["Sep", 2050],
  ["Oct", 2215],
  ["Nov", 2290],
  ["Dec", 2134.6],
];
const catRow = (n, v) =>
  col(
    row(
      t(n, 15, "font-weight: 600; flex: 1") +
        t(`€${v.toFixed(2)}`, 15, "font-weight: 600"),
    ) + bar((v / 968.3) * 100),
    5,
    "padding: 6px 0",
  );
screen(
  "Insights",
  "Insights",
  col(
    sub("Insights") +
      card(
        mu("Spent in December so far", 14) +
          t(
            "€2,134.60",
            34,
            "font-weight: 700; letter-spacing: -0.03em; line-height: 1.2",
          ) +
          mu("€155.40 less than all of November", 14, "margin-bottom: 14px") +
          `<div role="img" aria-label="Spending by month, July to December" style="display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px; align-items: end; height: 150px">${months.map(([m, v], i) => `<div style="display: flex; flex-direction: column; gap: 6px; align-items: center"><div style="width: 26px; height: ${Math.round((v / 2410) * 120)}px; border-radius: 5px 5px 0 0; background: ${i === 5 ? c.accent : c.line}"></div><div style="font-size: 13px; color: ${i === 5 ? c.ink : c.muted}">${m}</div></div>`).join("")}</div>`,
        "padding: 18px",
      ) +
      sect("Where it went") +
      card(
        [
          ["Housing", 968.3],
          ["Groceries", 412.3],
          ["Everything else", 335.3],
          ["Eating out", 186.5],
          ["Fun", 95.8],
          ["Transport", 74],
          ["Household", 62.4],
        ]
          .map(([n, v]) => catRow(n, v))
          .join(""),
        "padding: 8px 16px",
      ),
    10,
  ),
  { y: 1, x: 3 },
);

screen(
  "Accounts",
  "Accounts",
  col(
    head(
      "Accounts",
      btn(
        ic("plus"),
        `border-radius: 99px; background: ${c.card}`,
        "Add account",
      ),
    ) +
      col(
        mu("Net worth in euros", 14) +
          t(
            "€7,626.00",
            38,
            "font-weight: 700; letter-spacing: -0.03em; line-height: 1.15",
          ),
        0,
      ) +
      sect("Money you have") +
      card(
        item("wallet", "Checking", "Checked 18 December", "€2,846.12") +
          item("wallet", "Joint account", "Checked 1 December", "€1,204.55") +
          item("wallet", "Wallet", "Cash", "€64.30") +
          item("shield", "Savings", "€7,770 set aside for goals", "€12,480.00"),
        "padding: 6px 14px",
      ) +
      sect("Money you owe") +
      card(
        item("wallet", "Visa", "Credit card", "−€318.97") +
          item("train", "Car loan", "Loan", "−€8,650.00"),
        "padding: 6px 14px",
      ) +
      card(
        item("sun", "Travel", "Kept apart from euro totals", "$410.00"),
        "padding: 4px 14px",
      ),
    9,
  ),
  { tab: "Accounts", y: 2, x: 0 },
);

const tick = (a, b, v, on) =>
  row(
    `<div style="width: 26px; height: 26px; border-radius: 9px; display: flex; align-items: center; justify-content: center; flex: none; ${on ? `background: ${c.accent}; color: ${c.on}` : `border: 2px solid ${c.muted}; box-sizing: border-box`}">${on ? ic("check", 17) : ""}</div><div style="flex: 1">${t(a, 16, "font-weight: 600")}${mu(b)}</div>` +
      t(v, 16, "font-weight: 600"),
    "min-height: 54px",
  );
screen(
  "StatementCheck",
  "Statement check",
  col(
    sub("Statement check") +
      card(
        row(
          `<div style="flex: 1">${mu("Bank says", 14)}${t("€2,846.12", 24, "font-weight: 700")}</div><div style="flex: 1">${mu("Ticked so far", 14)}${t("€2,870.12", 24, "font-weight: 700")}</div>`,
        ) +
          row(
            ic("search", 20, c.warn) +
              t(
                "€24.00 apart. One payment is not ticked.",
                15,
                `color: ${c.warn}; font-weight: 600`,
              ),
            "margin-top: 14px; gap: 8px",
          ),
        "padding: 18px",
      ) +
      mu("Checking, 18 to 24 December. Tick what is on your statement.", 15) +
      card(
        tick("Fresh Market", "24 December", "−€38.20", true) +
          tick("Rail ticket", "23 December", "−€24.00", false) +
          tick("To Savings", "23 December", "−€300.00", true) +
          tick("Northwind Studio", "22 December", "+€3,420.00", true) +
          tick("Bookshop", "22 December", "−€18.90", true),
        "padding: 6px 16px",
      ) +
      btn(
        `${ic("plus", 18)} Add one that is missing`,
        `color: ${c.accent}; font-size: 16px; font-weight: 600`,
      ) +
      `<div style="position: absolute; left: 18px; right: 18px; bottom: 30px; display: flex; flex-direction: column; gap: 8px">${btn("Finish the check", `width: 100%; min-height: 54px; border-radius: 17px; background: ${c.raised}; color: ${c.muted}; font-size: 17px; font-weight: 700`)}${mu("Ready when the difference is zero", 14, "text-align: center")}</div>`,
    12,
  ),
  { y: 2, x: 1 },
);

const more = (i, a, b) =>
  row(
    ic(i, 22, c.accent) +
      `<div style="flex: 1">${t(a, 16, "font-weight: 600")}${b ? mu(b) : ""}</div>` +
      ic("right", 18, c.muted),
    "min-height: 52px",
  );
screen(
  "More",
  "Settings and tools",
  col(
    sub("Settings and tools") +
      sect("Tools") +
      card(
        more("chart", "Insights", "Where your money goes") +
          more("rule", "Rules", "Sort transactions for you") +
          more("repeat", "Recurring", "Transactions that make themselves") +
          more("tag", "Categories and tags") +
          more("clip", "Receipts and files"),
        "padding: 6px 16px",
      ) +
      sect("This phone") +
      card(
        more("face", "Lock with face or fingerprint", "On, after 1 minute") +
          more("cal", "Reminders", "Bills, two days before") +
          more("sun", "Appearance", "Follows the phone"),
        "padding: 6px 16px",
      ) +
      sect("Your Firefly") +
      card(
        more("shield", "Connection", "firefly.example.com") +
          more("gear", "Currencies, export and the rest", "Opens the web app"),
        "padding: 6px 16px",
      ),
    8,
  ),
  { y: 2, x: 2 },
);

screen(
  "Offline",
  "No connection",
  col(
    head(
      "Today",
      btn(
        "A",
        `border-radius: 99px; background: ${c.raised}; font-weight: 700`,
        "Settings and tools",
      ),
    ) +
      card(
        row(
          ic("cloud", 22, c.warn) +
            `<div style="flex: 1">${t("No connection to your Firefly", 16, "font-weight: 700")}${mu("Figures are from 08:42 today.", 14)}</div>` +
            btn(
              "Retry",
              `color: ${c.accent}; font-weight: 700; font-size: 15px`,
            ),
        ),
      ) +
      sect("Waiting on this phone") +
      card(
        item("cup", "Coffee corner", "Not sent to Firefly yet", "−€4.60", {
          warn: true,
        }) +
          `<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 10px">${plain("Discard")}${plain("Review and send", `background: ${c.wash}; color: ${c.accent}`)}</div>`,
        "padding: 8px 14px 14px",
      ) +
      mu(
        "Nothing is sent by itself, so a payment is never added twice.",
        14,
        "padding: 0 4px",
      ) +
      card(
        mu("Left to spend this month", 14) +
          t(
            "€219.00",
            40,
            "font-weight: 700; letter-spacing: -0.03em; line-height: 1.15",
          ) +
          mu("Does not include what is waiting", 14),
        "padding: 18px",
      ),
    12,
  ),
  { tab: "Today", y: 3, x: 0 },
);

const input = (id, label, val, type = "text") =>
  `<div style="display: flex; flex-direction: column; gap: 6px"><label for="${id}" style="font-size: 15px; font-weight: 600">${label}</label><input id="${id}" type="${type}" value="${val}" style="font: inherit; font-size: 16px; height: 52px; box-sizing: border-box; padding: 0 16px; border-radius: 15px; border: 1px solid ${c.line}; background: ${c.card}; color: ${c.ink}"></div>`;
screen(
  "Connect",
  "First start",
  col(
    `<div style="width: 64px; height: 64px; border-radius: 21px; background: ${c.accent}; color: ${c.on}; display: flex; align-items: center; justify-content: center; margin: 40px 0 6px">${ic("wallet", 34)}</div>` +
      `<h1 style="margin: 0; font-size: 34px; line-height: 1.1; letter-spacing: -0.02em; font-weight: 700">Connect to your Firefly</h1>` +
      mu(
        "Your money data stays on your own server. The app talks to nothing else.",
        17,
        "line-height: 1.45; margin-bottom: 10px",
      ) +
      input("server", "Address", "https://firefly.example.com") +
      primary("Sign in with the browser", "margin-top: 6px") +
      plain("Use an access token instead") +
      row(
        ic("lock", 22, c.accent) +
          mu(
            "Your sign-in is kept in the phone’s secure storage and can be removed at any time.",
            15,
          ),
        "align-items: flex-start; margin-top: 14px",
      ),
    14,
  ),
  { y: 3, x: 1 },
);

screen(
  "NewMonth",
  "Empty month",
  col(
    head(
      "Plan",
      btn(
        `January ${ic("down", 16)}`,
        `padding: 0 14px; border-radius: 99px; background: ${c.card}; font-size: 14px; font-weight: 600`,
      ),
    ) +
      seg(["Budgets", "Bills", "Goals"], "Budgets") +
      card(
        col(
          `<div style="display: flex; justify-content: center">${dot("plan", c.accent)}</div>` +
            t("Plan January", 24, "font-weight: 700; text-align: center") +
            mu(
              "Start with the limits you had in December, then change what you need.",
              16,
              "text-align: center; line-height: 1.45",
            ) +
            primary("Copy December, €1,050.00") +
            plain("Start from zero"),
          14,
        ),
        "padding: 28px 18px",
      ) +
      sect("December’s limits") +
      card(
        [
          ["Groceries", "€500.00"],
          ["Eating out", "€180.00"],
          ["Fun", "€150.00"],
          ["Transport", "€120.00"],
          ["Household", "€100.00"],
        ]
          .map(([a, b]) =>
            row(
              t(a, 16, "flex: 1") + t(b, 16, "font-weight: 600"),
              "min-height: 33px",
            ),
          )
          .join(""),
        "padding: 8px 16px",
      ),
    12,
  ),
  { tab: "Plan", y: 3, x: 2 },
);

c = LIGHT;
screen("TodayLight", "Today, light", today(), { tab: "Today", y: 3, x: 3 });

const title = (text, y) => ({
  x: 0,
  y: y * 1200 - 230,
  text,
  kind: "title1",
  maxW: 1800,
});
const existing = process.env.CANVAS_AT ?? "2026-12-24T00:00:00Z";
writeFileSync(
  `${out}canvas.json`,
  JSON.stringify(
    {
      v: 3,
      createdOnFiles: { v: 1, at: existing },
      title: "Firefly mobile app",
      launch: { view: "canvas" },
      pages: [],
      boards,
      order,
      notes: {
        daily: title("Every day", 0),
        plan: title("Plan and look back", 1),
        accounts: title("Accounts and tools", 2),
        states: title("First start, no connection, empty and light", 3),
      },
      designSystems: [],
    },
    null,
    2,
  ),
);
console.log(order.length, "screens");
