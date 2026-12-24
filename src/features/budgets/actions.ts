"use server";

import { newId, runAction } from "@/lib/form-action";
import {
  FormProblem,
  recordId,
  requireValid,
  value,
  type FormState,
} from "@/lib/forms";
import { resolvePeriod, shiftPeriod } from "@/lib/period";
import { getToday } from "@/lib/today";
import { budgetDraftFromForm, limitDraftFromForm } from "./form-data";
import {
  budgetPayload,
  getBudget,
  listLimitsInRange,
  validateBudgetDraft,
  validateBudgetLimitDraft,
} from "./service";

export async function saveBudgetAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const draft = budgetDraftFromForm(form);
    requireValid(validateBudgetDraft(draft));
    if (!form.get("id")) {
      const response = await client.request("budgets.store", {
        body: budgetPayload(draft),
      });
      return {
        message: `${draft.name.trim()} added`,
        href: `/budgets/${newId(response.data)}`,
      };
    }
    const id = recordId(form);
    const existing = await getBudget(client, id);
    if (!existing) throw new FormProblem("This budget no longer exists.");
    await client.request("budgets.update", {
      pathParameters: { budget: id },
      body: budgetPayload(draft, existing),
    });
    return { message: "Budget saved" };
  });
}

export async function deleteBudgetAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    await client.request("budgets.delete", {
      pathParameters: { budget: recordId(form) },
    });
    return { message: "Budget deleted", href: "/budgets" };
  });
}

export async function saveLimitAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const budget = recordId(form, "budget_id");
    const draft = limitDraftFromForm(form);
    requireValid(validateBudgetLimitDraft(draft));
    const body = {
      start: draft.start,
      end: draft.end,
      amount: draft.amount,
      currency_code: draft.currencyCode,
    };
    if (form.get("limit_id"))
      await client.request("budgets.limits.update", {
        pathParameters: { budget, budgetLimit: recordId(form, "limit_id") },
        body,
      });
    else
      await client.request("budgets.limits.store", {
        pathParameters: { budget },
        body,
      });
    return { message: "Limit saved" };
  });
}

export async function deleteLimitAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    await client.request("budgets.limits.delete", {
      pathParameters: {
        budget: recordId(form, "budget_id"),
        budgetLimit: recordId(form, "limit_id"),
      },
    });
    return { message: "Limit removed" };
  });
}

/** Repeats last month's limits for budgets that have none this month. */
export async function copyLimitsAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const today = await getToday();
    const period = resolvePeriod(value(form, "period"), today);
    const before = shiftPeriod(period, -1, today);
    if (period.kind !== "month" || !before)
      throw new FormProblem("Choose a month first.");
    const [earlier, current] = await Promise.all([
      listLimitsInRange(client, before.start, before.end),
      listLimitsInRange(client, period.start, period.end),
    ]);
    const taken = new Set(current.map((limit) => limit.budgetId));
    const wanted = earlier.filter(
      (limit) =>
        !taken.has(limit.budgetId) &&
        limit.start === before.start &&
        limit.end === before.end,
    );
    // One after another: a failure leaves a clear, repeatable state.
    let copied = 0;
    for (const limit of wanted) {
      await client.request("budgets.limits.store", {
        pathParameters: { budget: limit.budgetId },
        body: {
          start: period.start,
          end: period.end,
          amount: limit.amount,
          currency_code: limit.currencyCode,
        },
      });
      copied += 1;
    }
    if (copied === 0)
      throw new FormProblem(`${before.label} has no limits left to copy.`);
    return {
      message: `${copied} ${copied === 1 ? "limit" : "limits"} copied from ${before.label}`,
    };
  });
}
