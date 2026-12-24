import assert from "node:assert/strict";
import test from "node:test";
import {
  moveMoney,
  mapPiggyBanks,
  mapPiggyEvents,
  piggyPayload,
  validatePiggyDraft,
} from "../src/features/piggy-banks/service.ts";

function draft(overrides = {}) {
  return {
    name: "Holiday",
    targetAmount: "1000",
    startDate: "2026-01-01",
    targetDate: "",
    order: "",
    notes: "",
    objectGroupTitle: "",
    accountId: "1",
    currentAmount: "0",
    currencyCode: "EUR",
    ...overrides,
  };
}

test("piggy mapping keeps multi-account allocations and events", () => {
  const pigs = mapPiggyBanks({
    data: [
      {
        id: "1",
        attributes: {
          name: "Holiday",
          target_amount: "1000.00",
          current_amount: "250.00",
          percentage: 25,
          start_date: "2026-01-01",
          currency_code: "SEK",
          currency_decimal_places: 2,
          accounts: [
            {
              account_id: "2",
              name: "Bank",
              current_amount: "200.00",
            },
            {
              account_id: "3",
              name: "Cash",
              current_amount: "50.00",
            },
          ],
        },
      },
    ],
  });
  assert.equal(pigs[0].accounts.length, 2);
  assert.equal(pigs[0].currencyCode, "SEK");
  assert.equal(pigs[0].accounts[0].currencyCode, "SEK");
  assert.equal(pigs[0].accounts[0].decimalPlaces, 2);
  assert.equal(pigs[0].percentage, 25);
  assert.equal(
    mapPiggyEvents({
      data: [
        {
          id: "9",
          attributes: {
            amount: "10.00",
            date: "2026-01-02",
            transaction_journal_id: "5",
          },
        },
      ],
    })[0].journalId,
    "5",
  );
});

test("piggy validation enforces target, dates, account and reserved amount", () => {
  assert.equal(validatePiggyDraft(draft()).ok, true);
  const bad = validatePiggyDraft(
    draft({
      name: "",
      targetAmount: "-1",
      startDate: "bad",
      targetDate: "bad",
      accountId: "",
      currentAmount: "-1",
      currencyCode: "",
    }),
  );
  assert.equal(bad.ok, false);
  for (const key of [
    "name",
    "targetAmount",
    "startDate",
    "targetDate",
    "accountId",
    "currentAmount",
    "currencyCode",
  ])
    assert.ok(bad.errors[key]);
  assert.equal(
    validatePiggyDraft(draft({ targetDate: "2025-01-01" })).ok,
    false,
  );
});

test("editing a goal leaves its money alone", () => {
  assert.deepEqual(piggyPayload(draft()).accounts, [
    { account_id: "1", current_amount: "0" },
  ]);
  const edited = piggyPayload(draft(), true);
  assert.equal("accounts" in edited, false);
  assert.equal(edited.target_date, null);
  assert.equal(edited.notes, "");
});

test("moving money keeps the other accounts and never goes below zero", () => {
  const goal = {
    decimalPlaces: 2,
    accounts: [
      { accountId: "2", currentAmount: "100.000000000000" },
      { accountId: "3", currentAmount: "50" },
    ],
  };
  assert.deepEqual(moveMoney(goal, "2", "12.50"), [
    { account_id: "3", current_amount: "50" },
    { account_id: "2", current_amount: "112.50" },
  ]);
  assert.equal(moveMoney(goal, "3", "-50.01"), null);
  assert.equal(moveMoney(goal, "3", "-50")[1].current_amount, "0.00");
});
