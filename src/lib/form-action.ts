import { revalidatePath } from "next/cache";
import { ApiClientError, type createApiClient } from "./api/client";
import { getSessionApiContext } from "./auth/api-context";
import { FormProblem, type FormState } from "./forms";

type ApiClient = ReturnType<typeof createApiClient>;

export class NotConnectedError extends Error {}

/** The verified API client, or a readable error for the UI. */
export async function requireClient(): Promise<ApiClient> {
  const context = await getSessionApiContext().catch(() => null);
  if (!context)
    throw new NotConnectedError("Your session ended. Connect again to go on.");
  if (context.compatibility.status !== "verified")
    throw new NotConnectedError(
      "The Firefly III version could not be verified, so changes are blocked.",
    );
  return context.client;
}

/** The one path for every change made from a form: check, send, explain. */
export async function runAction(
  work: (client: ApiClient) => Promise<{ message: string; href?: string }>,
): Promise<FormState> {
  try {
    const done = await work(await requireClient());
    // With an href the browser moves on and refreshes there. Rendering this
    // page again would fail when its record was just deleted.
    if (!done.href) revalidatePath("/", "layout");
    return { ok: true, errors: {}, ...done };
  } catch (error) {
    if (error instanceof ApiClientError)
      return {
        ok: false,
        message: error.message,
        errors: { ...error.fieldMessages },
      };
    if (error instanceof FormProblem)
      return { ok: false, message: error.message, errors: error.errors };
    if (error instanceof NotConnectedError)
      return { ok: false, message: error.message, errors: {} };
    return {
      ok: false,
      message:
        "Something went wrong and nothing was confirmed. Reload to check before trying again.",
      errors: {},
    };
  }
}

/** The id Firefly gave a new record. */
export function newId(payload: unknown): string {
  const id = (payload as { data?: { id?: unknown } } | null)?.data?.id;
  return typeof id === "string" ? id : "";
}
