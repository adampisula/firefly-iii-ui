/** The transaction editor's model and its translation to Firefly's API. */
import { addAmounts } from "../../lib/finance/decimal.ts";
import type { TransactionGroupView } from "../transactions/service.ts";

export type EntryType = "withdrawal" | "deposit" | "transfer";

export interface EntryRow {
  journalId?: string;
  description: string;
  amount: string;
  /** The other side: shop, employer, loan. Unused for transfers. */
  payee: string;
  payeeId: string;
  category: string;
  budgetId: string;
  billId: string;
  tags: string;
  notes: string;
  foreignAmount: string;
  foreignCurrency: string;
}

export interface EntryDraft {
  groupId?: string;
  type: EntryType;
  date: string;
  /** Own account: money leaves it, or arrives in it for a deposit. */
  accountId: string;
  /** Receiving own account of a transfer. */
  toAccountId: string;
  currencyCode: string;
  title: string;
  rows: EntryRow[];
}

export interface EntryAccount {
  id: string;
  name: string;
  type: string;
  role: string | null;
  balance: string;
  currencyCode: string;
  decimalPlaces: number;
}

export interface EntryOptions {
  accounts: readonly EntryAccount[];
  payees: readonly { id: string; name: string }[];
  payers: readonly { id: string; name: string }[];
  categories: readonly string[];
  budgets: readonly { id: string; name: string }[];
  bills: readonly { id: string; name: string }[];
  tags: readonly string[];
  currencies: readonly { code: string; name: string }[];
  today: string;
}

export type EntryErrors = Record<string, string>;

export function blankRow(): EntryRow {
  return {
    description: "",
    amount: "",
    payee: "",
    payeeId: "",
    category: "",
    budgetId: "",
    billId: "",
    tags: "",
    notes: "",
    foreignAmount: "",
    foreignCurrency: "",
  };
}

const TYPES = new Set(["withdrawal", "deposit", "transfer"]);

function trimAmount(value: string): string {
  return value.includes(".")
    ? value.replace(/(\.\d\d)\d*?0+$/, "$1").replace(/\.$/, "")
    : value;
}

/** Null for system transactions (opening balance, reconciliation). */
export function draftFromGroup(group: TransactionGroupView): EntryDraft | null {
  const first = group.journals[0];
  if (!first || !group.journals.every((row) => TYPES.has(row.type)))
    return null;
  const type = first.type as EntryType;
  const own = type === "deposit" ? "destinationId" : "sourceId";
  return {
    groupId: group.id,
    type,
    date: first.date.slice(0, 10),
    accountId: first[own],
    toAccountId: type === "transfer" ? first.destinationId : "",
    currencyCode: first.currencyCode,
    title: group.journals.length > 1 ? group.title : "",
    rows: [...group.journals]
      .sort((left, right) => Number(left.journalId) - Number(right.journalId))
      .map((row) => ({
        journalId: row.journalId,
        description: row.description,
        amount: trimAmount(row.amount),
        payee:
          type === "withdrawal"
            ? row.destinationName
            : type === "deposit"
              ? row.sourceName
              : "",
        payeeId:
          type === "withdrawal"
            ? row.destinationId
            : type === "deposit"
              ? row.sourceId
              : "",
        category: row.categoryName ?? "",
        budgetId: row.budgetId ?? "",
        billId: row.billId ?? "",
        tags: row.tags.join(", "),
        notes: row.notes ?? "",
        foreignAmount: row.foreignAmount ? trimAmount(row.foreignAmount) : "",
        foreignCurrency: row.foreignCurrencyCode ?? "",
      })),
  };
}

/**
 * Accepts "12,50", "1 200", "1.234,56" and small sums such as "12.50+3".
 * Returns a plain decimal string, or null when it is not an amount.
 */
export function parseAmount(input: string): string | null {
  const parts = input.replace(/[\s'’€$£]/g, "").split("+");
  const values = parts.map((part) => {
    const comma = part.lastIndexOf(",");
    const dot = part.lastIndexOf(".");
    let plain = part;
    if (comma > -1 && dot > -1) {
      const group = comma > dot ? "." : ",";
      plain = part.replaceAll(group, "").replace(",", ".");
    } else if (comma > -1) {
      plain = /^\d{1,3}(,\d{3})+$/.test(part)
        ? part.replaceAll(",", "")
        : part.replace(",", ".");
    }
    return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(plain) ? plain : null;
  });
  if (values.some((value) => value === null)) return null;
  const amounts = values as string[];
  if (amounts.length === 1)
    return amounts[0].replace(/^\./, "0.").replace(/\.$/, "");
  const places = Math.max(
    2,
    ...amounts.map((value) => value.split(".")[1]?.length ?? 0),
  );
  return addAmounts(amounts, places);
}

export function validateEntry(draft: EntryDraft): EntryErrors {
  const errors: EntryErrors = {};
  if (!TYPES.has(draft.type)) errors.type = "Choose what kind this is.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) errors.date = "Enter a date.";
  if (!/^\d+$/.test(draft.accountId)) errors.accountId = "Choose an account.";
  if (draft.type === "transfer") {
    if (!/^\d+$/.test(draft.toAccountId))
      errors.toAccountId = "Choose where the money goes.";
    else if (draft.toAccountId === draft.accountId)
      errors.toAccountId = "Choose two different accounts.";
  }
  if (draft.rows.length === 0 || draft.rows.length > 100)
    errors.rows = "Add between 1 and 100 lines.";
  if (draft.rows.length > 1 && !draft.title.trim())
    errors.title = "Give the split transaction a name.";
  draft.rows.forEach((row, index) => {
    const amount = parseAmount(row.amount);
    if (!amount || !/[1-9]/.test(amount))
      errors[`rows.${index}.amount`] = "Enter an amount above zero.";
    if (
      draft.type !== "transfer" &&
      !row.payee.trim() &&
      !row.description.trim()
    )
      errors[`rows.${index}.payee`] =
        draft.type === "deposit"
          ? "Say who paid you."
          : "Say who or what you paid.";
    if (Boolean(row.foreignAmount.trim()) !== Boolean(row.foreignCurrency))
      errors[`rows.${index}.foreignAmount`] =
        "Enter both the foreign amount and its currency.";
    else if (row.foreignAmount.trim() && !parseAmount(row.foreignAmount))
      errors[`rows.${index}.foreignAmount`] = "Enter a valid amount.";
  });
  return errors;
}

export function entryPayload(
  draft: EntryDraft,
  options: { applyRules: boolean; rejectDuplicates: boolean },
): Record<string, unknown> {
  const editing = Boolean(draft.groupId);
  return {
    apply_rules: options.applyRules,
    fire_webhooks: true,
    ...(editing ? {} : { error_if_duplicate_hash: options.rejectDuplicates }),
    // Firefly requires a title for splits; an empty one clears it otherwise.
    ...(draft.rows.length > 1
      ? { group_title: draft.title.trim() }
      : editing
        ? { group_title: "" }
        : {}),
    transactions: draft.rows.map((row) => {
      const payee = row.payee.trim() || row.description.trim();
      const other = row.payeeId ? { id: row.payeeId } : { name: payee };
      const side = (prefix: "source" | "destination", account: object) =>
        Object.fromEntries(
          Object.entries(account).map(([key, value]) => [
            `${prefix}_${key}`,
            value,
          ]),
        );
      const own = { id: draft.accountId };
      const accounts =
        draft.type === "transfer"
          ? {
              ...side("source", own),
              ...side("destination", { id: draft.toAccountId }),
            }
          : draft.type === "deposit"
            ? { ...side("source", other), ...side("destination", own) }
            : { ...side("source", own), ...side("destination", other) };
      const foreign = row.foreignAmount.trim();
      // On update, "" and "0" clear a field and a missing key keeps it.
      const clearable = (key: string, value: string, empty = "") =>
        value ? { [key]: value } : editing ? { [key]: empty } : {};
      const tags = row.tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean);
      return {
        ...(row.journalId ? { transaction_journal_id: row.journalId } : {}),
        type: draft.type,
        date: draft.date,
        amount: parseAmount(row.amount),
        currency_code: draft.currencyCode,
        description:
          row.description.trim() ||
          payee ||
          (draft.type === "transfer" ? "Transfer" : ""),
        ...accounts,
        ...clearable("category_name", row.category.trim()),
        ...(draft.type === "withdrawal"
          ? {
              ...clearable("budget_id", row.budgetId, "0"),
              ...clearable("bill_id", row.billId, "0"),
            }
          : editing
            ? { budget_id: "0", bill_id: "0" }
            : {}),
        ...(tags.length > 0 || editing ? { tags } : {}),
        ...clearable("notes", row.notes.trim()),
        ...(foreign
          ? {
              foreign_amount: parseAmount(foreign),
              foreign_currency_code: row.foreignCurrency,
            }
          : {}),
      };
    }),
  };
}

export function entryTotal(rows: readonly EntryRow[]): string {
  const amounts = rows.flatMap((row) => parseAmount(row.amount) ?? []);
  return addAmounts(amounts, 2);
}

/** What a page can prefill when it opens the add dialog. */
export type AddRequest = Partial<Omit<EntryDraft, "rows">> & {
  payee?: string;
  category?: string;
  budgetId?: string;
  billId?: string;
  description?: string;
  amount?: string;
};

export function startDraft(
  options: EntryOptions,
  request: AddRequest = {},
): EntryDraft {
  const account =
    options.accounts.find((item) => item.id === request.accountId) ??
    options.accounts[0];
  return {
    type: request.type ?? "withdrawal",
    date: request.date ?? options.today,
    accountId: account?.id ?? "",
    toAccountId: request.toAccountId ?? "",
    currencyCode: account?.currencyCode ?? "",
    title: "",
    rows: [
      {
        ...blankRow(),
        payee: request.payee ?? "",
        category: request.category ?? "",
        budgetId: request.budgetId ?? "",
        billId: request.billId ?? "",
        description: request.description ?? "",
        amount: request.amount ?? "",
      },
    ],
  };
}
