import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { resolvePeriod } from "../../src/lib/period.ts";
import { redirectSystemPath } from "../src/app/+native-intent.ts";
import { pressKey } from "../src/lib/keypad.ts";
import { formatAmount, spokenAmount } from "../src/lib/money.ts";
import { amountOf } from "../src/lib/numbers.ts";
import {
  billTotals,
  budgetCurrency,
  budgetTotal,
  planReminders,
} from "../src/lib/plan.ts";
import { readAddress } from "../src/lib/server.ts";

const press = (keys, places = 2) =>
  [...keys].reduce(
    (now, key) => pressKey(now, key === "<" ? "del" : key, places),
    "",
  );

test("the keypad only makes amounts that can be saved", () => {
  assert.equal(press("12.5"), "12.5");
  assert.equal(press("12.567"), "12.56");
  assert.equal(press("0012"), "12");
  assert.equal(press(".5"), "0.5");
  assert.equal(press("1..5"), "1.5");
  assert.equal(press("12<3"), "13");
  assert.equal(press("<"), "");
  assert.equal(press("5+2.50"), "5+2.50");
  assert.equal(press("+5++1"), "5+1");
  assert.equal(press("12.5", 0), "125");
  assert.equal(press("123456789012345"), "1234567890");
});

test("money is written exactly, the way the phone writes it", () => {
  const en = { locale: "en-GB" };
  assert.equal(
    formatAmount("-12345678901234.565", "EUR", 2, en),
    "−€12,345,678,901,234.57",
  );
  assert.equal(formatAmount("5", "EUR", 2, { ...en, plus: true }), "+€5.00");
  assert.equal(formatAmount("5", "EUR", 2, { ...en, short: true }), "€5");
  assert.equal(formatAmount("-0.001", "EUR", 2, en), "€0.00");
  assert.equal(formatAmount("1200", "JPY", 0, en), "JP¥1,200");
  assert.match(
    formatAmount("1234.5", "EUR", 2, { locale: "nl-NL" }),
    /^€\s1\.234,50$/,
  );
  assert.match(spokenAmount("-3", "EUR", 2), /^minus /);
});

test("typed amounts are read in either notation", () => {
  assert.equal(amountOf("1.250,00"), "1250.00");
  assert.equal(amountOf("-9"), "-9");
  assert.equal(amountOf(" "), "");
  assert.equal(amountOf("ten"), "ten");
});

test("the server address is cleaned and never carries a sign-in", () => {
  const origin = (text) => {
    const result = readAddress(text);
    return result.ok ? result.origin : null;
  };
  assert.equal(origin("Firefly.Example.com"), "https://firefly.example.com");
  assert.equal(origin("http://10.0.0.5:8080/"), "http://10.0.0.5:8080");
  assert.equal(
    origin("https://home.lan/money/login"),
    "https://home.lan/money",
  );
  for (const bad of [
    "",
    "ftp://home.lan",
    "https://me:secret@home.lan",
    "https://home.lan?token=1",
    "javascript:alert(1)",
  ])
    assert.equal(origin(bad), null, bad);
  assert.equal(readAddress("http://home.lan").insecure, true);
  assert.equal(readAddress("home.lan").insecure, false);
});

const line = (amount, spent, currencyCode = "EUR") => ({
  limit: amount === null ? null : { amount },
  spent,
  currencyCode,
  decimalPlaces: 2,
});
const december = resolvePeriod("2026-12", "2026-12-24");

test("what is left never mixes currencies or rounds up", () => {
  const lines = [
    line("100.00", "30.00"),
    line("50.00", "19.99"),
    line(null, "500.00"),
    line("900.00", "0", "USD"),
  ];
  const total = budgetTotal(lines, "EUR", december, "2026-12-24");
  assert.equal(total.left, "100.01");
  assert.equal(total.daysLeft, 8);
  assert.equal(total.perDay, "12.50");
  assert.equal(
    budgetTotal([line("10", "11")], "EUR", december, "2026-12-24").perDay,
    null,
  );
  assert.equal(budgetTotal([], "EUR", december, "2026-12-24"), null);
  assert.equal(budgetCurrency([line("1", "0", "USD")], "EUR"), "USD");
});

const due = (name, date, state = "due", amount = "10") => ({
  key: `${name}-${date}`,
  date,
  state,
  amount,
  currencyCode: "EUR",
  bill: { name, decimalPlaces: 2 },
});

test("bills add up and reminders say nothing about money", () => {
  const all = [
    due("Rent", "2026-12-24"),
    due("Gym", "2026-12-26"),
    due("Water", "2026-12-28", "paid", "4.5"),
  ];
  assert.deepEqual(billTotals(all, "EUR"), {
    code: "EUR",
    places: 2,
    open: "20.00",
    paid: "4.50",
    all: "24.50",
  });
  const plan = planReminders(all, "2026-12-24", 12, 1);
  assert.deepEqual(
    plan.map((item) => [item.date, item.title]),
    [["2026-12-25", "Gym is due tomorrow"]],
  );
  assert.doesNotMatch(JSON.stringify(plan), /€|10/);
  assert.equal(planReminders(all, "2026-12-24", 8, 0).length, 2);
});

test("every page but the sign-in is closed without a session", () => {
  const root = fileURLToPath(new URL("../src/app/", import.meta.url));
  const layout = readFileSync(`${root}_layout.tsx`, "utf8");
  const listed = new Set(
    [
      .../const SIGNED_IN = \[(.*?)\];/s.exec(layout)[1].matchAll(/"([^"]+)"/g),
    ].map(([, name]) => name),
  );
  // These two have their own line in the guarded part of the layout.
  const guarded = layout
    .split("<Stack.Protected")
    .find((part) => part.includes("SIGNED_IN.map"));
  assert.ok(guarded, "the list is used in a guard");
  for (const name of ["(tabs)", "add"])
    assert.ok(guarded.includes(`name="${name}"`), name);
  const pages = readdirSync(root, { recursive: true })
    .map(String)
    .filter((path) => path.endsWith(".tsx") && !path.includes("_layout"))
    .map((path) => path.replace(/\.tsx$/, ""))
    .filter((path) => !path.startsWith("(tabs)/"));
  for (const page of pages)
    if (!page.startsWith("+") && page !== "connect" && page !== "add")
      assert.ok(listed.has(page), `${page} opens without a sign-in`);
});

test("the code from a browser sign-in never becomes a page", () => {
  const to = (path) => redirectSystemPath({ path });
  for (const path of [
    "fireflyphone://signed-in?code=abc&state=x",
    "fireflyphone:///signed-in?code=abc",
    "/signed-in?code=abc",
    "signed-in",
  ])
    assert.equal(to(path), "/connect", path);
  assert.equal(to("fireflyphone://expo-sharing"), "/add");
  assert.equal(to("/budget/3"), "/budget/3");
});
