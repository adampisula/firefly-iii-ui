"use server";

import { newId, runAction } from "@/lib/form-action";
import { recordId, requireValid, type FormState } from "@/lib/forms";
import { draftFromForm } from "./form-data";
import { accountPayload, validateAccountDraft } from "./service";

export async function saveAccountAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const draft = draftFromForm(form);
    requireValid(validateAccountDraft(draft));
    if (!form.get("id")) {
      const response = await client.request("accounts.store", {
        body: accountPayload(draft),
      });
      return {
        message: `${draft.name.trim()} added`,
        href: `/accounts/${newId(response.data)}`,
      };
    }
    const body = accountPayload(draft, true);
    // An account keeps the currency its transactions were made in.
    delete body.currency_code;
    await client.request("accounts.update", {
      pathParameters: { account: recordId(form) },
      body,
    });
    return { message: "Account saved" };
  });
}

export async function deleteAccountAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    await client.request("accounts.delete", {
      pathParameters: { account: recordId(form) },
    });
    return { message: "Account deleted", href: "/accounts" };
  });
}
