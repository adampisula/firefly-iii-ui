"use server";

import { getAccount } from "@/features/accounts/service";
import { newId, runAction } from "@/lib/form-action";
import {
  amount,
  checked,
  FormProblem,
  recordId,
  requireValid,
  value,
  type FormState,
} from "@/lib/forms";
import { idFor } from "./lookup";
import {
  getRecurrence,
  recurrencePayload,
  validateRecurrenceDraft,
  type RecurrenceDraft,
} from "./service";

function draftFromForm(form: FormData): RecurrenceDraft {
  return {
    type: value(form, "type"),
    title: value(form, "title"),
    amount: amount(form, "amount"),
    accountId: value(form, "account_id"),
    payee: value(form, "payee"),
    toAccountId: value(form, "to_account_id"),
    currencyCode: value(form, "currency_code"),
    category: value(form, "category"),
    budgetId: value(form, "budget_id"),
    firstDate: value(form, "first_date"),
    repeats: value(form, "repeats"),
    skip: value(form, "skip").trim(),
    until: value(form, "until"),
    applyRules: checked(form, "apply_rules", true),
    active: checked(form, "active", true),
    notes: value(form, "notes"),
  };
}

export async function saveRecurrenceAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const draft = draftFromForm(form);
    const existing = form.get("id")
      ? await getRecurrence(client, recordId(form))
      : undefined;
    if (existing === null)
      throw new FormProblem("This recurring transaction no longer exists.");
    const split = existing && existing.transactions.length > 1;
    // Amounts and accounts of several lines are neither shown nor sent.
    requireValid(
      validateRecurrenceDraft(
        split
          ? {
              ...draft,
              amount: "1",
              accountId: "0",
              toAccountId: "1",
              payee: "-",
            }
          : draft,
      ),
    );
    if (split) {
      await client.request("recurrences.update", {
        pathParameters: { recurrence: existing.id },
        body: recurrencePayload(draft, { other: "", category: null }, existing),
      });
      return { message: "Recurring transaction saved" };
    }
    draft.currencyCode =
      (await getAccount(client, draft.accountId))?.currencyCode ?? "";
    const ids = {
      other:
        draft.type === "transfer"
          ? draft.toAccountId
          : await idFor(
              client,
              draft.payee,
              draft.type === "deposit" ? "revenue" : "expense",
            ),
      category: draft.category.trim()
        ? await idFor(client, draft.category, "category")
        : null,
    };
    if (existing) {
      await client.request("recurrences.update", {
        pathParameters: { recurrence: existing.id },
        body: recurrencePayload(draft, ids, existing),
      });
      return { message: "Recurring transaction saved" };
    }
    const response = await client.request("recurrences.store", {
      body: recurrencePayload(draft, ids),
    });
    return {
      message: `${draft.title.trim()} added`,
      href: `/recurrences/${newId(response.data)}`,
    };
  });
}

export async function deleteRecurrenceAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    await client.request("recurrences.delete", {
      pathParameters: { recurrence: recordId(form) },
    });
    return { message: "Recurring transaction deleted", href: "/recurrences" };
  });
}

export async function triggerRecurrenceAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const date = value(form, "date");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
      throw new FormProblem("Choose a date.");
    await client.request("recurrences.trigger", {
      pathParameters: { recurrence: recordId(form) },
      query: { date },
      body: {},
    });
    return { message: "Transaction created" };
  });
}
