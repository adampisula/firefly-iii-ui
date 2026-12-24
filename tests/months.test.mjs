import assert from "node:assert/strict";
import test from "node:test";
import { clearedBalance } from "../src/features/accounts/statement.ts";
import {
  breakdownRows,
  changePercent,
} from "../src/features/analysis/breakdown.ts";
import { mapInsights } from "../src/features/analysis/service.ts";
import {
  budgetLines,
  budgetTone,
  monthPace,
} from "../src/features/budgets/month.ts";
import {
  budgetPayload,
  mapBudgetLimits,
  mapBudgets,
} from "../src/features/budgets/service.ts";
import {
  currencyChanges,
  mapCurrencies,
} from "../src/features/currencies/service.ts";
import { mapAccountSearch } from "../src/features/search/service.ts";
import { billsInPeriod } from "../src/features/subscriptions/month.ts";
import { yearlyCost } from "../src/features/subscriptions/service.ts";
import { toFeedItem } from "../src/features/transactions/feed.ts";
import {
  mergeSearches,
  NO_FILTERS,
  searchQueries,
  searchQuery,
} from "../src/features/transactions/query.ts";
import { canRenewSession } from "../src/lib/auth/session.ts";
import {
  addAmounts,
  formatMoney,
  negate,
  tidyAmount,
} from "../src/lib/finance/decimal.ts";
import {
  asMonth,
  monthsEnding,
  relativeDays,
  resolvePeriod,
  shiftPeriod,
} from "../src/lib/period.ts";

const today = "2026-12-24";
const december = resolvePeriod(undefined, today);

test("periods cover whole months, leap days and year ends", () => {
  assert.equal(december.key, "2026-12");
  assert.equal(december.end, "2026-12-31");
  assert.equal(december.current, true);
  assert.equal(resolvePeriod("2024-02", today).end, "2024-02-29");
  assert.equal(shiftPeriod(december, 1, today).key, "2027-01");
  assert.equal(
    shiftPeriod(resolvePeriod("2026", today), -1, today).key,
    "2025",
  );
  assert.equal(shiftPeriod(resolvePeriod("all", today), 1, today), null);
  assert.equal(resolvePeriod("30d", today).start, "2026-11-25");
  assert.equal(resolvePeriod("2026-13", today).key, "2026-12");
  assert.equal(asMonth(resolvePeriod("2025", today), today).key, "2025-12");
  assert.deepEqual(
    monthsEnding(resolvePeriod("2026-01", today), 3, today).map(
      (month) => month.key,
    ),
    ["2025-11", "2025-12", "2026-01"],
  );
  assert.match(relativeDays("2026-12-27", today), /3 days/);
});

test("filters become a Firefly search with exclusive dates", () => {
  assert.equal(searchQuery(NO_FILTERS, december), null);
  assert.equal(searchQuery({ ...NO_FILTERS, type: "deposit" }, december), null);
  assert.equal(
    searchQuery({ ...NO_FILTERS, q: "12,50", type: "withdrawal" }, december),
    "amount_is:12.50 type:withdrawal date_after:2026-11-30 date_before:2027-01-01",
  );
  assert.equal(
    searchQuery(
      { ...NO_FILTERS, category: 'Eating "out"', accountId: "1 OR 2" },
      resolvePeriod("all", today),
    ),
    'category_is:"Eating out"',
  );
  assert.match(
    searchQuery({ ...NO_FILTERS, category: "none" }, december),
    /^has_no_category:true -type:transfer /,
  );
});

test("words are also looked for in payees and notes", () => {
  const all = resolvePeriod("all", today);
  const ask = (q) => searchQueries({ ...NO_FILTERS, q }, all);
  assert.deepEqual(ask(""), []);
  assert.deepEqual(ask("heijn"), [
    "heijn",
    'account_contains:"heijn"',
    'notes_contains:"heijn"',
  ]);
  assert.deepEqual(ask("12,50"), ["amount_is:12.50"]);
  assert.deepEqual(ask("tag_is:food"), ["tag_is:food"]);
  assert.deepEqual(ask("shop -food"), ["shop -food"]);
});

test("several searches become one list without doubles", () => {
  const group = (id, date) => ({ id, journals: [{ date }] });
  const list = (total, ...groups) => ({ groups, total, page: 1, pageCount: 1 });
  const merged = mergeSearches(
    [
      list(2, group("3", "2026-12-03"), group("1", "2026-12-01")),
      list(2, group("4", "2026-12-04"), group("3", "2026-12-03")),
      list(0),
    ],
    1,
    2,
  );
  assert.deepEqual(
    merged.groups.map((item) => item.id),
    ["4", "3"],
  );
  assert.equal(merged.total, 3);
  assert.equal(merged.pageCount, 2);
});

test("money is added and shown exactly", () => {
  assert.equal(addAmounts(["0.1", "0.2"], 2), "0.30");
  assert.equal(addAmounts([], 2), "0.00");
  assert.equal(negate("-0.00"), "0.00");
  assert.equal(tidyAmount("500"), "500");
  assert.equal(tidyAmount("75.000000000000"), "75");
  assert.equal(tidyAmount("12.500000000000"), "12.50");
  const show = (amount, code, decimalPlaces) =>
    formatMoney({ amount, code, decimalPlaces }, "en-US").replace(
      /\u00a0/g,
      " ",
    );
  assert.equal(
    show("-123456789012345.670000000000", "EUR", 2),
    "-€123,456,789,012,345.67",
  );
  assert.equal(show("0.001", "KWD", 3), "KWD 0.001");
  assert.equal(show("1", "JPY", 0), "¥1");
});

test("transactions show the sign from the chosen account's side", () => {
  const journal = {
    type: "transfer",
    date: "2026-12-05T00:00:00+01:00",
    description: "Card payment",
    amount: "273.990000000000",
    currencyCode: "EUR",
    decimalPlaces: 2,
    sourceId: "1",
    sourceName: "Checking",
    destinationId: "9",
    destinationName: "Visa",
    categoryName: null,
    budgetName: null,
    billName: null,
    tags: [],
    reconciled: false,
  };
  const group = { id: "3", title: "", journals: [journal] };
  assert.equal(toFeedItem(group).amount, "273.99");
  assert.equal(toFeedItem(group, "1").amount, "-273.99");
  assert.equal(toFeedItem(group, "9").amount, "273.99");
  const parts = {
    id: "4",
    title: "Shop",
    journals: [
      { ...journal, type: "withdrawal", amount: "1.10", categoryName: "A" },
      { ...journal, type: "withdrawal", amount: "2.20", categoryName: "B" },
    ],
  };
  const item = toFeedItem(parts);
  assert.equal(item.amount, "-3.30");
  assert.equal(item.category, null);
  assert.equal(item.splits, 2);
});

test("insights keep one currency and compare with the month before", () => {
  const point = (id, name, difference, currency_code = "EUR") => ({
    id,
    name,
    difference,
    currency_code,
  });
  const rows = breakdownRows(
    mapInsights([
      point("1", "Food", "-50.00"),
      point("2", "Rent", "-900.00"),
      point("3", "Trip", "-70.00", "USD"),
      point("4", "Zero", "0.00"),
    ]),
    mapInsights([point("1", "Food", "-40.00")]),
    "EUR",
  );
  assert.deepEqual(
    rows.map((row) => [row.name, row.amount, row.before]),
    [
      ["Rent", "900.00", null],
      ["Food", "50.00", "40.00"],
    ],
  );
  assert.equal(changePercent("50", "40"), 25);
  assert.equal(changePercent("50", null), null);
  assert.equal(changePercent("50", "0"), null);
});

test("budget lines use the month's own limit and warn when ahead", () => {
  const budgets = mapBudgets({
    data: [
      {
        id: "1",
        attributes: {
          name: "Food",
          active: true,
          currency_code: "EUR",
          currency_decimal_places: 2,
          spent: [
            { sum: "-60.00", currency_code: "EUR", currency_decimal_places: 2 },
          ],
        },
      },
      { id: "2", attributes: { name: "Old", active: false } },
    ],
  });
  const limit = (id, start, end, amount) => ({
    id,
    attributes: {
      budget_id: "1",
      start: `${start}T00:00:00+01:00`,
      end: `${end}T23:59:59+01:00`,
      amount,
      spent: [
        { sum: "-60.00", currency_code: "EUR", currency_decimal_places: 2 },
      ],
      currency_code: "EUR",
      currency_decimal_places: 2,
    },
  });
  const [line, ...others] = budgetLines(
    budgets,
    mapBudgetLimits({
      data: [
        limit("8", "2026-10-01", "2026-12-31", "900"),
        limit("9", "2026-12-01", "2026-12-31", "100"),
      ],
    }),
    december,
  );
  assert.equal(others.length, 0);
  assert.equal(line.limit.id, "9");
  assert.equal(line.spent, "60.00");
  assert.equal(line.left, "40.00");
  assert.equal(line.ratio, 0.6);
  const pace = monthPace(december, today);
  assert.ok(Math.abs(pace - 24 / 31) < 1e-9);
  assert.equal(budgetTone(0.6, pace), undefined);
  assert.equal(budgetTone(0.95, pace), "warn");
  assert.equal(budgetTone(1.01, pace), "bad");
  assert.equal(monthPace(resolvePeriod("2026-11", today), today), null);
});

test("turning off an automatic budget sends what Firefly insists on", () => {
  const draft = {
    name: "Food",
    active: true,
    order: "",
    notes: "",
    autoBudgetType: "none",
    autoBudgetAmount: "",
    autoBudgetPeriod: "",
    currencyCode: "EUR",
  };
  const edited = budgetPayload(draft, true);
  assert.equal(edited.auto_budget_type, "none");
  assert.equal(edited.auto_budget_amount, "1");
  assert.equal(edited.auto_budget_period, "monthly");
});

test("a paid bill is not listed as due again", () => {
  const bill = {
    id: "1",
    name: "Rent",
    active: true,
    currencyCode: "EUR",
    amountAvg: "1180",
    amountMax: "1180",
    paidDates: [
      {
        date: "2026-12-03T00:00:00+01:00",
        groupId: "5",
        amount: "-1180",
        currencyCode: "EUR",
      },
    ],
    payDates: ["2026-12-01T00:00:00+01:00"],
  };
  const gym = {
    ...bill,
    id: "2",
    name: "Gym",
    paidDates: [],
    payDates: ["2026-12-20", "2026-12-27", "2027-01-27"],
  };
  assert.deepEqual(
    billsInPeriod([bill, gym], december, today).map((due) => [
      due.bill.name,
      due.date,
      due.state,
    ]),
    [
      ["Rent", "2026-12-03", "paid"],
      ["Gym", "2026-12-20", "late"],
      ["Gym", "2026-12-27", "due"],
    ],
  );
});

test("a statement balance leaves out what is not ticked", () => {
  assert.equal(clearedBalance("100.00", ["-12.50", "30.00"], 2), "82.50");
  assert.equal(clearedBalance("100.00", [], 2), "100.00");
});

test("a currency edit sends only what changed", () => {
  const [usd] = mapCurrencies({
    data: [
      {
        id: "1",
        attributes: {
          name: "US Dollar",
          code: "USD",
          symbol: "$",
          decimal_places: 2,
          enabled: true,
        },
      },
    ],
  });
  const draft = {
    name: "Dollar",
    code: "USD",
    symbol: "$",
    decimalPlaces: "2",
  };
  assert.deepEqual(currencyChanges(draft, usd), { name: "Dollar" });
});

test("account search keeps the balance and whether it is open", () => {
  const [account, ...rest] = mapAccountSearch({
    data: [
      {
        id: "9",
        attributes: {
          name: "Savings",
          type: "asset",
          active: false,
          currency_code: "EUR",
          currency_decimal_places: 2,
          current_balance: "50.00",
        },
      },
      { id: "10", attributes: {} },
    ],
  });
  assert.equal(rest.length, 0);
  assert.equal(account.active, false);
  assert.equal(account.currentBalance, "50.00");
});

test("a session is renewed after a day but not kept forever", () => {
  const day = 86_400_000;
  const now = Date.parse("2026-12-24T12:00:00Z");
  assert.equal(canRenewSession(now - day, now), true);
  assert.equal(canRenewSession(now - 400 * day, now), false);
});

test("yearly cost follows the rhythm", () => {
  const cost = (amountAvg, repeatFreq, skip) =>
    yearlyCost({ amountAvg, repeatFreq, skip });
  assert.equal(cost("10", "monthly", 0), 120);
  assert.equal(cost("10", "monthly", 1), 60);
  assert.equal(cost("10", "yearly", 0), 10);
});
