"use server";

import { newId, runAction } from "@/lib/form-action";
import { recordId, requireValid, type FormState } from "@/lib/forms";
import { billDraftFromForm } from "./form-data";
import { billPayload, validateBillDraft } from "./service";

export async function saveBillAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const draft = billDraftFromForm(form);
    requireValid(validateBillDraft(draft));
    if (!form.get("id")) {
      const response = await client.request("bills.store", {
        body: billPayload(draft),
      });
      return {
        message: `${draft.name.trim()} added`,
        href: `/subscriptions/${newId(response.data)}`,
      };
    }
    await client.request("bills.update", {
      pathParameters: { bill: recordId(form) },
      body: billPayload(draft, true),
    });
    return { message: "Subscription saved" };
  });
}

export async function deleteBillAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    await client.request("bills.delete", {
      pathParameters: { bill: recordId(form) },
    });
    return { message: "Subscription deleted", href: "/subscriptions" };
  });
}
