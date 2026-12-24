"use server";

import { runAction } from "@/lib/form-action";
import { FormProblem, recordId, value, type FormState } from "@/lib/forms";

export async function saveLinkTypeAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const body = {
      name: value(form, "name").trim(),
      inward: value(form, "inward").trim(),
      outward: value(form, "outward").trim(),
    };
    const errors = Object.fromEntries(
      Object.entries(body).flatMap(([key, text]) =>
        text ? [] : [[key, "Fill this in."]],
      ),
    );
    if (Object.keys(errors).length > 0)
      throw new FormProblem("Check the marked fields.", errors);
    if (form.get("id"))
      await client.request("link-types.update", {
        pathParameters: { linkType: recordId(form) },
        body,
      });
    else await client.request("link-types.store", { body });
    return {
      message: form.get("id") ? "Link type saved" : `${body.name} added`,
    };
  });
}

export async function deleteLinkTypeAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    await client.request("link-types.delete", {
      pathParameters: { linkType: recordId(form) },
    });
    return { message: "Link type deleted" };
  });
}
