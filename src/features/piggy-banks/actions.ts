"use server";

import { getAccount } from "@/features/accounts/service";
import { negate } from "@/lib/finance/decimal";
import { newId, runAction } from "@/lib/form-action";
import {
  amount,
  FormProblem,
  recordId,
  requireValid,
  value,
  type FormState,
} from "@/lib/forms";
import { piggyDraftFromForm } from "./form-data";
import {
  getPiggyBank,
  moveMoney,
  piggyPayload,
  validatePiggyDraft,
} from "./service";

export async function savePiggyAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const draft = piggyDraftFromForm(form);
    if (!form.get("id")) {
      // A goal is counted in the currency of the account that holds it.
      draft.currencyCode = /^\d+$/.test(draft.accountId)
        ? ((await getAccount(client, draft.accountId))?.currencyCode ?? "")
        : "EUR";
      requireValid(validatePiggyDraft(draft));
      const response = await client.request("piggy-banks.store", {
        body: piggyPayload(draft),
      });
      return {
        message: `${draft.name.trim()} added`,
        href: `/piggy-banks/${newId(response.data)}`,
      };
    }
    requireValid(validatePiggyDraft(draft, true));
    await client.request("piggy-banks.update", {
      pathParameters: { piggyBank: recordId(form) },
      body: piggyPayload(draft, true),
    });
    return { message: "Goal saved" };
  });
}

/** Puts money aside for a goal, or takes it back out. */
export async function moveGoalMoneyAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const id = recordId(form);
    const goal = await getPiggyBank(client, id);
    if (!goal) throw new FormProblem("This goal no longer exists.");
    const change = amount(form, "amount");
    if (!/^\d+(\.\d+)?$/.test(change) || Number(change) <= 0)
      throw new FormProblem("Check the marked fields.", {
        amount: "Enter an amount above zero.",
      });
    const out = value(form, "direction") === "out";
    const accounts = moveMoney(
      goal,
      value(form, "account_id"),
      out ? negate(change) : change,
    );
    if (!accounts)
      throw new FormProblem("Check the marked fields.", {
        amount: "There is less than that in this goal.",
      });
    await client.request("piggy-banks.update", {
      pathParameters: { piggyBank: id },
      body: { accounts },
    });
    return {
      message: out ? `Taken out of ${goal.name}` : `Added to ${goal.name}`,
    };
  });
}

export async function deletePiggyAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    await client.request("piggy-banks.delete", {
      pathParameters: { piggyBank: recordId(form) },
    });
    return { message: "Goal deleted", href: "/piggy-banks" };
  });
}
