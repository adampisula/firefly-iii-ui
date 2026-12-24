"use server";

import { runAction } from "@/lib/form-action";
import { FormProblem, type FormState } from "@/lib/forms";

/** Which accounts the overview lists, shared with Firefly's own home page. */
export async function saveOverviewAccountsAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const ids = form
      .getAll("accounts")
      .map(Number)
      .filter((id) => Number.isSafeInteger(id) && id > 0);
    if (ids.length === 0) throw new FormProblem("Choose at least one account.");
    await client.request("preferences.store", {
      body: { name: "frontpageAccounts", data: ids },
    });
    return { message: "Overview updated" };
  });
}
