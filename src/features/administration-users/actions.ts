"use server";

import { runAction } from "@/lib/form-action";
import {
  checked,
  FormProblem,
  recordId,
  value,
  type FormState,
} from "@/lib/forms";

export async function saveUserAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const email = value(form, "email").trim();
    if (!/^[^@\s]+@[^@\s]+$/.test(email))
      throw new FormProblem("Check the marked fields.", {
        email: "Enter an email address.",
      });
    const body = {
      email,
      role: value(form, "role"),
      blocked: checked(form, "blocked"),
    };
    if (form.get("id"))
      await client.request("users.update", {
        pathParameters: { user: recordId(form) },
        body,
      });
    else await client.request("users.store", { body });
    return { message: form.get("id") ? "User saved" : `${email} added` };
  });
}

export async function deleteUserAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    await client.request("users.delete", {
      pathParameters: { user: recordId(form) },
    });
    return { message: "User deleted" };
  });
}

export async function saveConfigAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const key = value(form, "key");
    if (!/^[\w.-]+$/.test(key))
      throw new FormProblem("This setting cannot be changed.");
    await client.request("configuration.update", {
      pathParameters: { dynamicConfigKey: key },
      body: { value: value(form, "value") },
    });
    return { message: "Setting saved" };
  });
}
