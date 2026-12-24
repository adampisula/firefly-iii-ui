import assert from "node:assert/strict";
import test from "node:test";
import {
  draftFromGroup,
  entryPayload,
  entryTotal,
  parseAmount,
  startDraft,
  validateEntry,
} from "../src/features/entry/draft.ts";
import { storeEntry } from "../src/features/entry/writes.ts";
import { ApiClientError } from "../src/lib/api/errors.ts";
import { amount, checked } from "../src/lib/forms.ts";

const row = (overrides = {}) => ({
  description: "",
  amount: "10",
  payee: "Shop",
  payeeId: "",
  category: "",
  budgetId: "",
  billId: "",
  tags: "",
  notes: "",
  foreignAmount: "",
  foreignCurrency: "",
  ...overrides,
});
const draft = (overrides = {}) => ({
  type: "withdrawal",
  date: "2026-12-24",
  accountId: "1",
  toAccountId: "",
  currencyCode: "EUR",
  title: "",
  rows: [row()],
  ...overrides,
});
const options = { applyRules: true, rejectDuplicates: true };

test("amounts are read the way people type them, without floating point", () => {
  for (const [typed, expected] of [
    ["12.50", "12.50"],
    ["12,5", "12.5"],
    ["1 200", "1200"],
    ["1.234,56", "1234.56"],
    ["1,234.56", "1234.56"],
    ["1,234", "1234"],
    ["€ 9", "9"],
    [".5", "0.5"],
    ["12.50+3", "15.50"],
    ["0.1+0.2", "0.30"],
    ["999999999999.999999", "999999999999.999999"],
    ["500", "500"],
  ])
    assert.equal(parseAmount(typed), expected, typed);
  for (const typed of ["", "abc", "1..2", "12-3", "1+", "-5"])
    assert.equal(parseAmount(typed), null, typed);
});

test("form amounts keep their sign and unreadable input", () => {
  const form = new FormData();
  form.set("a", "-1.250,00");
  form.set("b", "ten");
  form.set("off", "off");
  assert.equal(amount(form, "a"), "-1250.00");
  assert.equal(amount(form, "b"), "ten");
  assert.equal(amount(form, "missing"), "");
  assert.equal(checked(form, "off", true), false);
  assert.equal(checked(form, "missing", true), true);
});

test("an entry needs an amount, a payee and two different accounts", () => {
  assert.deepEqual(validateEntry(draft()), {});
  const empty = validateEntry(
    draft({ accountId: "", rows: [row({ amount: "0", payee: "" })] }),
  );
  assert.deepEqual(Object.keys(empty).sort(), [
    "accountId",
    "rows.0.amount",
    "rows.0.payee",
  ]);
  assert.ok(
    validateEntry(draft({ type: "transfer", toAccountId: "1" })).toAccountId,
  );
  assert.ok(validateEntry(draft({ rows: [row(), row()] })).title);
  assert.ok(
    validateEntry(draft({ rows: [row({ foreignAmount: "5" })] }))[
      "rows.0.foreignAmount"
    ],
  );
});

test("a new expense names the payee; empty fields are left out", () => {
  const payload = entryPayload(draft(), options);
  assert.equal(payload.error_if_duplicate_hash, true);
  assert.equal("group_title" in payload, false);
  assert.deepEqual(payload.transactions, [
    {
      type: "withdrawal",
      date: "2026-12-24",
      amount: "10",
      currency_code: "EUR",
      description: "Shop",
      source_id: "1",
      destination_name: "Shop",
    },
  ]);
});

test("income arrives in the own account", () => {
  const [line] = entryPayload(draft({ type: "deposit" }), options).transactions;
  assert.equal(line.source_name, "Shop");
  assert.equal(line.destination_id, "1");
});

test("editing keeps every split and clears emptied fields", () => {
  const payload = entryPayload(
    draft({
      groupId: "7",
      title: "Weekend shop",
      rows: [
        row({ journalId: "11", tags: "a, b" }),
        row({ journalId: "12", budgetId: "3" }),
      ],
    }),
    options,
  );
  assert.equal("error_if_duplicate_hash" in payload, false);
  assert.equal(payload.group_title, "Weekend shop");
  const [first, second] = payload.transactions;
  assert.equal(first.transaction_journal_id, "11");
  assert.equal(second.transaction_journal_id, "12");
  assert.deepEqual(first.tags, ["a", "b"]);
  assert.equal(first.budget_id, "0");
  assert.equal(first.category_name, "");
  assert.equal(first.notes, "");
  assert.equal(second.budget_id, "3");
});

test("a saved transaction opens as it was, in the order it was entered", () => {
  const journal = (id, extra = {}) => ({
    journalId: id,
    type: "withdrawal",
    date: "2026-12-20T00:00:00+01:00",
    description: `Part ${id}`,
    amount: "24.950000000000",
    sourceId: "5",
    sourceName: "Joint",
    destinationId: "47",
    destinationName: "Shop",
    currencyCode: "EUR",
    categoryName: null,
    budgetId: null,
    billId: null,
    tags: [],
    notes: null,
    foreignAmount: null,
    foreignCurrencyCode: null,
    ...extra,
  });
  const group = (...journals) => ({ id: "9", title: "Weekend", journals });
  const opened = draftFromGroup(group(journal("12"), journal("11")));
  assert.deepEqual(
    opened.rows.map((item) => item.journalId),
    ["11", "12"],
  );
  assert.equal(opened.title, "Weekend");
  assert.equal(opened.rows[0].amount, "24.95");
  assert.equal(opened.date, "2026-12-20");
  assert.equal(entryTotal(opened.rows), "49.90");
  assert.equal(
    draftFromGroup(group(journal("1", { type: "reconciliation" }))),
    null,
  );
});

test("a prefilled entry falls back to the first account and today", () => {
  const start = startDraft(
    {
      accounts: [{ id: "1", currencyCode: "EUR" }],
      today: "2026-12-24",
    },
    { accountId: "999", payee: "Gym", billId: "4" },
  );
  assert.equal(start.accountId, "1");
  assert.equal(start.currencyCode, "EUR");
  assert.equal(start.date, "2026-12-24");
  assert.equal(start.rows[0].billId, "4");
});

test("a payment can be added again after its twin was deleted", async () => {
  const refused = () =>
    new ApiClientError("Refused", "invalid", 422, false, [], {
      "transactions.0.description": "Duplicate of transaction #7.",
    });
  const run = async (twin, allowDuplicate = false) => {
    const strict = [];
    const client = {
      request: async (operation, { body } = {}) => {
        if (operation === "transactions.show") return twin();
        strict.push(body.error_if_duplicate_hash);
        if (body.error_if_duplicate_hash) throw refused();
        return { data: {} };
      },
    };
    await storeEntry(client, draft(), { applyRules: true, allowDuplicate });
    return strict;
  };
  const fail = (status) => () => {
    throw new ApiClientError("No", "failed", status);
  };
  assert.deepEqual(await run(fail(404)), [true, false]);
  assert.deepEqual(await run(fail(404), true), [false]);
  // Still there, or not sure: the person decides.
  await assert.rejects(
    run(() => ({ data: {} })),
    /Refused/,
  );
  await assert.rejects(run(fail(500)), /Refused/);
});
