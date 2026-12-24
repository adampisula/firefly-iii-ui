"use server";

import { revalidatePath } from "next/cache";
import { ApiClientError } from "@/lib/api/client";
import {
  getTransactionGroup,
  mapSingleGroup,
} from "@/features/transactions/service";
import {
  entryPayload,
  validateEntry,
  type EntryDraft,
  type EntryErrors,
} from "./draft";
import { NotConnectedError, requireClient } from "./server";
import {
  duplicateOf,
  fieldErrors,
  snapshot,
  storeEntry,
  writeRows,
  type FieldSnapshot,
  type FieldValues,
} from "./writes";

export type { FieldSnapshot, FieldValues };

export interface EntryResult {
  ok: boolean;
  message: string;
  id?: string;
  errors?: EntryErrors;
  duplicate?: boolean;
}

function readable(error: unknown): string {
  if (error instanceof NotConnectedError || error instanceof ApiClientError)
    return error.message;
  return "Something went wrong and nothing was confirmed. Check the list before trying again.";
}

export async function saveEntryAction(
  draft: EntryDraft,
  options: { applyRules: boolean; allowDuplicate?: boolean },
): Promise<EntryResult> {
  const errors = validateEntry(draft);
  if (Object.keys(errors).length > 0)
    return { ok: false, message: "Check the marked fields.", errors };
  if (draft.groupId && !/^\d+$/.test(draft.groupId))
    return { ok: false, message: "This transaction cannot be edited." };
  try {
    const client = await requireClient();
    const response = draft.groupId
      ? await client.request("transactions.update", {
          pathParameters: { transactionGroup: draft.groupId },
          body: entryPayload(draft, {
            applyRules: options.applyRules,
            rejectDuplicates: !options.allowDuplicate,
          }),
        })
      : await storeEntry(client, draft, options);
    revalidatePath("/", "layout");
    return {
      ok: true,
      id: mapSingleGroup(response.data)?.id,
      message: draft.groupId ? "Changes saved" : "Transaction added",
    };
  } catch (error) {
    if (duplicateOf(error) !== null)
      return {
        ok: false,
        duplicate: true,
        message:
          "An identical transaction already exists. Save this one as well?",
      };
    if (error instanceof ApiClientError && error.status === 422) {
      const messages = Object.values(error.fieldMessages);
      return {
        ok: false,
        message: messages[0] ?? error.message,
        errors: fieldErrors(error),
      };
    }
    return { ok: false, message: readable(error) };
  }
}

export interface FieldResult {
  ok: boolean;
  message: string;
  previous: FieldSnapshot[];
}

function validIds(ids: readonly string[]): boolean {
  return (
    ids.length > 0 && ids.length <= 200 && ids.every((id) => /^\d+$/.test(id))
  );
}

export async function setFieldsAction(
  groupIds: string[],
  values: FieldValues,
): Promise<FieldResult> {
  const previous: FieldSnapshot[] = [];
  if (!validIds(groupIds))
    return { ok: false, message: "Select up to 200 transactions.", previous };
  try {
    const client = await requireClient();
    for (const id of groupIds) {
      const group = await getTransactionGroup(client, id);
      if (!group) throw new Error("missing");
      await writeRows(client, group, () => values);
      previous.push(snapshot(group));
    }
    const count = groupIds.length;
    return {
      ok: true,
      previous,
      message: count === 1 ? "Updated" : `${count} transactions updated`,
    };
  } catch (error) {
    return {
      ok: false,
      previous,
      message:
        previous.length > 0
          ? `Stopped after ${previous.length} of ${groupIds.length}. ${readable(error)}`
          : readable(error),
    };
  } finally {
    revalidatePath("/", "layout");
  }
}

export async function restoreFieldsAction(
  snapshots: FieldSnapshot[],
): Promise<{ ok: boolean; message: string }> {
  if (!validIds(snapshots.map((snapshot) => snapshot.groupId)))
    return { ok: false, message: "There is nothing to undo." };
  try {
    const client = await requireClient();
    for (const snapshot of snapshots) {
      const group = await getTransactionGroup(client, snapshot.groupId);
      if (!group) continue;
      await writeRows(client, group, (journalId) =>
        snapshot.rows.find((row) => row.journalId === journalId),
      );
    }
    return { ok: true, message: "Change undone" };
  } catch (error) {
    return { ok: false, message: readable(error) };
  } finally {
    revalidatePath("/", "layout");
  }
}

export async function deleteEntriesAction(
  groupIds: string[],
): Promise<{ ok: boolean; message: string }> {
  if (!validIds(groupIds))
    return { ok: false, message: "Select up to 200 transactions." };
  let done = 0;
  try {
    const client = await requireClient();
    for (const id of groupIds) {
      await client.request("transactions.delete", {
        pathParameters: { transactionGroup: id },
      });
      done += 1;
    }
    return {
      ok: true,
      message: done === 1 ? "Transaction deleted" : `${done} deleted`,
    };
  } catch (error) {
    return {
      ok: false,
      message: `Deleted ${done} of ${groupIds.length}. ${readable(error)}`,
    };
  } finally {
    revalidatePath("/", "layout");
  }
}
