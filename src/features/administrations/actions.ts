"use server";

import { runAction } from "@/lib/form-action";
import { FormProblem, recordId, value, type FormState } from "@/lib/forms";

export async function saveAdministrationAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const title = value(form, "title").trim();
    if (!title)
      throw new FormProblem("Check the marked fields.", {
        title: "Enter a name.",
      });
    await client.request("user-groups.update", {
      pathParameters: { userGroup: recordId(form) },
      body: {
        title,
        primary_currency_code: value(form, "primary_currency_code"),
      },
    });
    return { message: "Administration saved" };
  });
}
