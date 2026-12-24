"use server";

import { newId, runAction } from "@/lib/form-action";
import { FormProblem, recordId, value, type FormState } from "@/lib/forms";

export async function createWebhookAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const title = value(form, "title").trim();
    const url = value(form, "url").trim();
    const errors: Record<string, string> = {};
    if (!title) errors.title = "Give the webhook a name.";
    if (!/^https:\/\/\S+$/.test(url))
      errors.url = "Enter an address that starts with https://.";
    if (Object.keys(errors).length > 0)
      throw new FormProblem("Check the marked fields.", errors);
    const response = await client.request("webhooks.store", {
      body: {
        title,
        url,
        active: true,
        triggers: [value(form, "trigger")],
        responses: [value(form, "response")],
        deliveries: [value(form, "delivery")],
      },
    });
    return {
      message: `${title} added`,
      href: `/webhooks/${newId(response.data)}`,
    };
  });
}

export async function deleteWebhookAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    await client.request("webhooks.destroy", {
      pathParameters: { webhook: recordId(form) },
    });
    return { message: "Webhook deleted", href: "/webhooks" };
  });
}

export async function submitWebhookAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    await client.request("webhooks.submit", {
      pathParameters: { webhook: recordId(form) },
      body: {},
    });
    return { message: "Waiting messages are being sent" };
  });
}
