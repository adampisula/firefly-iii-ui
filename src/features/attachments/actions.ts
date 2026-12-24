"use server";

import { runAction } from "@/lib/form-action";
import { FormProblem, recordId, value, type FormState } from "@/lib/forms";

export async function updateAttachmentAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const title = value(form, "title").trim();
    if (!title)
      throw new FormProblem("Check the marked fields.", {
        title: "Enter a name.",
      });
    await client.request("attachments.update", {
      pathParameters: { attachment: recordId(form) },
      body: { title, notes: value(form, "notes") },
    });
    return { message: "File saved" };
  });
}

export async function deleteAttachmentAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    await client.request("attachments.delete", {
      pathParameters: { attachment: recordId(form) },
    });
    return { message: "File deleted" };
  });
}
