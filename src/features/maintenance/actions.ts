"use server";

import { runAction } from "@/lib/form-action";
import { FormProblem, value, type FormState } from "@/lib/forms";
import { DATA_KINDS } from "./kinds";

function confirmed(form: FormData, word: string) {
  if (value(form, "confirm").trim().toUpperCase() !== word)
    throw new FormProblem("Check the marked fields.", {
      confirm: `Type ${word} to go on.`,
    });
}

export async function destroyDataAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const objects = value(form, "objects");
    const kind = DATA_KINDS.find((item) => item.value === objects);
    if (!kind) throw new FormProblem("Choose what to delete.");
    confirmed(form, "DELETE");
    await client.request("data.destroy", {
      query: { objects, unused: value(form, "unused") === "true" },
    });
    return { message: `${kind.label} deleted` };
  });
}

export async function purgeDataAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    confirmed(form, "PURGE");
    await client.request("data.purge");
    return { message: "Deleted records are gone for good" };
  });
}
