"use server";

import { revalidatePath } from "next/cache";
import { ApiClientError } from "@/lib/api/client";
import { NotConnectedError, requireClient } from "@/features/entry/server";
import { attachFile, setReconciled } from "@/features/entry/writes";
import { getTransactionGroup, type ApiClient } from "./service";

export interface Outcome {
  ok: boolean;
  message: string;
}

const ID = /^\d+$/;

async function attempt(
  message: string,
  run: (client: ApiClient) => Promise<unknown>,
): Promise<Outcome> {
  try {
    await run(await requireClient());
    revalidatePath("/", "layout");
    return { ok: true, message };
  } catch (error) {
    if (error instanceof ApiClientError)
      return {
        ok: false,
        message: Object.values(error.fieldMessages)[0] ?? error.message,
      };
    return {
      ok: false,
      message:
        error instanceof NotConnectedError
          ? error.message
          : "That did not work. Check the transaction and try again.",
    };
  }
}

export async function setReconciledAction(
  groupId: string,
  reconciled: boolean,
): Promise<Outcome> {
  if (!ID.test(groupId)) return { ok: false, message: "Unknown transaction." };
  return attempt(
    reconciled ? "Marked as checked" : "No longer marked as checked",
    (client) => setReconciled(client, groupId, reconciled),
  );
}

/** Marks everything on a statement as checked. */
export async function reconcileAction(
  groupIds: readonly string[],
): Promise<Outcome> {
  if (groupIds.length === 0 || !groupIds.every((id) => ID.test(id)))
    return { ok: false, message: "Unknown transaction." };
  let done = 0;
  const result = await attempt(
    `${groupIds.length} marked as checked`,
    async (client) => {
      for (const id of groupIds) {
        await setReconciled(client, id, true);
        done += 1;
      }
    },
  );
  return result.ok || done === 0
    ? result
    : {
        ok: false,
        message: `${done} of ${groupIds.length} were marked, then it stopped: ${result.message}`,
      };
}

export async function attachFileAction(
  journalId: string,
  form: FormData,
): Promise<Outcome> {
  const file = form.get("file");
  if (!ID.test(journalId) || !(file instanceof File) || file.size === 0)
    return { ok: false, message: "Choose a file that is not empty." };
  const content = new Blob([file], { type: "application/octet-stream" });
  return attempt(`${file.name} attached`, (client) =>
    attachFile(client, journalId, file.name, content),
  );
}

export async function removeAttachmentAction(id: string): Promise<Outcome> {
  if (!ID.test(id)) return { ok: false, message: "Unknown file." };
  return attempt("File deleted", (client) =>
    client.request("attachments.delete", {
      pathParameters: { attachment: id },
    }),
  );
}

export async function linkTransactionsAction(
  journalId: string,
  otherGroupId: string,
  linkTypeId: string,
  direction: "inward" | "outward",
): Promise<Outcome> {
  if (![journalId, otherGroupId, linkTypeId].every((id) => ID.test(id)))
    return { ok: false, message: "Choose a transaction to link." };
  return attempt("Transactions linked", async (client) => {
    const other = (await getTransactionGroup(client, otherGroupId))?.journals[0]
      ?.journalId;
    if (!other) throw new Error("missing");
    await client.request("transaction-links.store", {
      body: {
        link_type_id: linkTypeId,
        inward_id: direction === "inward" ? journalId : other,
        outward_id: direction === "inward" ? other : journalId,
      },
    });
  });
}

export async function unlinkAction(id: string): Promise<Outcome> {
  if (!ID.test(id)) return { ok: false, message: "Unknown link." };
  return attempt("Link removed", (client) =>
    client.request("transaction-links.delete", {
      pathParameters: { journalLink: id },
    }),
  );
}
