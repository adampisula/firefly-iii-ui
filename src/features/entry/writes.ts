/** Changes to transactions. The web app and the phone app both use these. */
import { ApiClientError } from "../../lib/api/errors.ts";
import {
  getTransactionGroup,
  type ApiClient,
  type TransactionGroupView,
} from "../transactions/service.ts";
import { entryPayload, type EntryDraft, type EntryErrors } from "./draft.ts";

const FIELD_NAMES: Readonly<Record<string, string>> = {
  amount: "amount",
  description: "payee",
  source_id: "payee",
  source_name: "payee",
  destination_id: "payee",
  destination_name: "payee",
  category_name: "category",
  budget_id: "budgetId",
  foreign_amount: "foreignAmount",
};

/** Firefly's field names, turned into those of the form. */
export function fieldErrors(error: ApiClientError): EntryErrors {
  return Object.fromEntries(
    Object.entries(error.fieldMessages).map(([path, message]) => {
      const match = /^transactions\.(\d+)\.(\w+)$/.exec(path);
      if (!match) return [path === "group_title" ? "title" : path, message];
      if (match[2] === "date") return ["date", message];
      return [`rows.${match[1]}.${FIELD_NAMES[match[2]] ?? "payee"}`, message];
    }),
  );
}

/** What Firefly says is the same: its number, "" when it gives none. */
export function duplicateOf(error: unknown): string | null {
  if (!(error instanceof ApiClientError) || error.status !== 422) return null;
  for (const message of Object.values(error.fieldMessages)) {
    const match = /duplicate of(?: transaction)?(?: #(\d+))?/i.exec(message);
    if (match) return match[1] ?? "";
  }
  return null;
}

/**
 * Adds a transaction. Firefly also refuses one that is the same as something
 * deleted, so adding a payment again after "Undo" would fail. It is then sent
 * once more: the refusal is proof that nothing was saved the first time.
 */
export async function storeEntry(
  client: ApiClient,
  draft: EntryDraft,
  options: { applyRules: boolean; allowDuplicate?: boolean },
) {
  const send = (rejectDuplicates: boolean) =>
    client.request("transactions.store", {
      body: entryPayload(draft, {
        applyRules: options.applyRules,
        rejectDuplicates,
      }),
    });
  try {
    return await send(!options.allowDuplicate);
  } catch (error) {
    const twin = duplicateOf(error);
    if (!twin) throw error;
    const deleted = await getTransactionGroup(client, twin).then(
      () => false,
      (reason: unknown) =>
        reason instanceof ApiClientError && reason.status === 404,
    );
    if (!deleted) throw error;
    return send(false);
  }
}

export interface FieldValues {
  category?: string;
  budgetId?: string;
}

export interface FieldSnapshot {
  groupId: string;
  rows: { journalId: string; category: string; budgetId: string }[];
}

/** Sends every journal ID: Firefly deletes the splits an update leaves out. */
export async function writeRows(
  client: ApiClient,
  group: TransactionGroupView,
  valuesFor: (journalId: string) => FieldValues | undefined,
) {
  await client.request("transactions.update", {
    pathParameters: { transactionGroup: group.id },
    body: {
      apply_rules: false,
      fire_webhooks: true,
      ...(group.journals.length > 1 ? { group_title: group.title } : {}),
      transactions: group.journals.map((row) => {
        const values = valuesFor(row.journalId);
        return {
          transaction_journal_id: row.journalId,
          ...(values?.category === undefined
            ? {}
            : { category_name: values.category }),
          ...(values?.budgetId === undefined || row.type !== "withdrawal"
            ? {}
            : { budget_id: values.budgetId || "0" }),
        };
      }),
    },
  });
}

export function snapshot(group: TransactionGroupView): FieldSnapshot {
  return {
    groupId: group.id,
    rows: group.journals.map((row) => ({
      journalId: row.journalId,
      category: row.categoryName ?? "",
      budgetId: row.budgetId ?? "",
    })),
  };
}

export async function setReconciled(
  client: ApiClient,
  groupId: string,
  reconciled: boolean,
) {
  const group = await getTransactionGroup(client, groupId);
  if (!group) throw new Error("missing");
  await client.request("transactions.update", {
    pathParameters: { transactionGroup: groupId },
    body: {
      apply_rules: false,
      fire_webhooks: false,
      ...(group.journals.length > 1 ? { group_title: group.title } : {}),
      transactions: group.journals.map((row) => ({
        transaction_journal_id: row.journalId,
        reconciled,
      })),
    },
  });
}

/** Firefly reads the bare request body, so a form upload arrives empty. */
export async function attachFile(
  client: ApiClient,
  journalId: string,
  name: string,
  content: Blob | Uint8Array,
): Promise<void> {
  const created = await client.request<{ data?: { id?: string } }>(
    "attachments.store",
    {
      body: {
        title: name,
        filename: name,
        attachable_type: "TransactionJournal",
        attachable_id: Number(journalId),
      },
    },
  );
  const id = created.data?.data?.id;
  if (!id) throw new Error("missing");
  const pathParameters = { attachment: id };
  try {
    await client.request("attachments.upload", {
      pathParameters,
      body: content,
    });
  } catch (error) {
    // Do not leave an empty file behind.
    await client
      .request("attachments.delete", { pathParameters })
      .catch(() => undefined);
    throw error;
  }
}
