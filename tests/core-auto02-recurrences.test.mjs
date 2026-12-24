import assert from "node:assert/strict";
import test from "node:test";
import {
  momentFor,
  mapRecurrences,
  recurrencePayload,
  validateRecurrenceDraft,
} from "../src/features/recurrences/service.ts";

function draft(overrides = {}) {
  return {
    type: "withdrawal",
    title: "Rent",
    amount: "100",
    accountId: "1",
    payee: "Landlord",
    toAccountId: "",
    currencyCode: "EUR",
    category: "",
    budgetId: "",
    firstDate: "2026-01-14",
    repeats: "monthly",
    skip: "0",
    until: "",
    applyRules: true,
    active: true,
    notes: "",
    ...overrides,
  };
}

test("recurrence mapping keeps repetitions, transactions and latest date", () => {
  const rows = mapRecurrences({
    data: [
      {
        id: "1",
        attributes: {
          title: "Rent",
          type: "withdrawal",
          first_date: "2026-01-01T00:00:00+00:00",
          latest_date: "2026-03-01T00:00:00+00:00",
          repetitions: [{ type: "monthly", moment: "", skip: 0 }],
          transactions: [
            {
              description: "Rent",
              amount: "100",
              source_id: "1",
              destination_id: "2",
              currency_code: "EUR",
            },
          ],
        },
      },
    ],
  });
  assert.equal(rows[0].latestDate?.slice(0, 10), "2026-03-01");
  assert.equal(rows[0].repetitions[0].type, "monthly");
  assert.equal(rows[0].transactions[0].amount, "100");
});

test("the day of the first payment sets the rhythm", () => {
  assert.equal(momentFor("daily", "2026-01-14"), "");
  assert.equal(momentFor("weekly", "2026-01-18"), "7");
  assert.equal(momentFor("monthly", "2026-01-14"), "14");
  assert.equal(momentFor("ndom", "2026-01-14"), "2,3");
  assert.equal(momentFor("yearly", "2026-01-14"), "2026-01-14");
});

test("recurrence validation names the missing fields", () => {
  assert.equal(validateRecurrenceDraft(draft()).ok, true);
  const bad = validateRecurrenceDraft(
    draft({ title: "", firstDate: "bad", amount: "0", accountId: "" }),
  );
  assert.equal(bad.ok, false);
  for (const key of ["title", "firstDate", "amount", "accountId"])
    assert.ok(bad.errors[key], key);
});

test("a new recurrence always sends an end date, an edit only a changed one", () => {
  const ids = { other: "9", category: null };
  const added = recurrencePayload(draft(), ids);
  assert.equal(added.repeat_until, null);
  assert.equal(added.type, "withdrawal");
  assert.equal(added.repetitions[0].moment, "14");
  assert.equal(added.transactions[0].destination_id, "9");
  assert.equal(added.transactions[0].budget_id, null);

  const [existing] = mapRecurrences({
    data: [
      {
        id: "1",
        attributes: {
          title: "Rent",
          type: "withdrawal",
          first_date: "2026-01-14T00:00:00+00:00",
          repeat_until: null,
          repetitions: [{ type: "monthly", moment: "31", skip: 0, weekend: 2 }],
          transactions: [{ id: "5", description: "Rent", amount: "90" }],
        },
      },
    ],
  });
  const edited = recurrencePayload(draft(), ids, existing);
  assert.equal("repeat_until" in edited, false);
  assert.equal("type" in edited, false);
  assert.equal(edited.repetitions[0].moment, "31");
  assert.equal(edited.repetitions[0].weekend, 2);
  assert.equal(edited.transactions[0].id, "5");
  assert.equal(
    recurrencePayload(draft({ until: "2026-12-31" }), ids, existing)
      .repeat_until,
    "2026-12-31",
  );
});

test("income comes from the payer into the own account", () => {
  const [line] = recurrencePayload(draft({ type: "deposit" }), {
    other: "9",
    category: "4",
  }).transactions;
  assert.equal(line.source_id, "9");
  assert.equal(line.destination_id, "1");
  assert.equal(line.category_id, "4");
});
