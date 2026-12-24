import { addAmounts, negate } from "../../lib/finance/decimal.ts";
import type { createApiClient } from "../../lib/api/client.ts";

export type ApiClient = ReturnType<typeof createApiClient>;

export interface PiggyAccount {
  accountId: string;
  name: string;
  currentAmount: string;
  currencyCode: string;
  decimalPlaces: number;
}

export interface PiggyBankRecord {
  id: string;
  name: string;
  targetAmount: string;
  currentAmount: string;
  currencyCode: string;
  decimalPlaces: number;
  percentage: number | null;
  /** What to put aside each month to make the target date. */
  savePerMonth: string | null;
  leftToSave: string | null;
  startDate: string | null;
  targetDate: string | null;
  order: number;
  notes: string | null;
  objectGroupTitle: string | null;
  accounts: readonly PiggyAccount[];
}

export interface PiggyEvent {
  id: string;
  amount: string;
  date: string | null;
  journalId: string | null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}
function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}
function nullableText(value: unknown): string | null {
  const v = text(value);
  return v || null;
}
function num(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function mapPiggyBanks(payload: unknown): PiggyBankRecord[] {
  const root = asRecord(payload);
  const data = Array.isArray(root.data) ? root.data : [];
  return data.flatMap((value) => {
    const resource = asRecord(value);
    const id = text(resource.id);
    const attributes = asRecord(resource.attributes);
    const name = text(attributes.name);
    if (!id || !name) return [];
    const accountsRaw = Array.isArray(attributes.accounts)
      ? attributes.accounts
      : [];
    const currencyCode = text(attributes.currency_code);
    const decimalPlaces = num(attributes.currency_decimal_places, 2);
    return [
      {
        id,
        name,
        targetAmount: text(attributes.target_amount),
        currentAmount: text(attributes.current_amount),
        currencyCode,
        decimalPlaces,
        percentage:
          typeof attributes.percentage === "number"
            ? attributes.percentage
            : null,
        savePerMonth: nullableText(attributes.save_per_month),
        leftToSave: nullableText(attributes.left_to_save),
        startDate: nullableText(attributes.start_date),
        targetDate: nullableText(attributes.target_date),
        order: num(attributes.order),
        notes: nullableText(attributes.notes),
        objectGroupTitle: nullableText(attributes.object_group_title),
        accounts: accountsRaw.flatMap((entry) => {
          const account = asRecord(entry);
          const accountId = text(account.id) || text(account.account_id);
          if (!accountId) return [];
          return [
            {
              accountId,
              name: text(account.name),
              currentAmount: text(account.current_amount),
              currencyCode: text(account.currency_code) || currencyCode,
              decimalPlaces:
                typeof account.currency_decimal_places === "number"
                  ? num(account.currency_decimal_places)
                  : decimalPlaces,
            },
          ];
        }),
      },
    ];
  });
}

export function mapPiggyBank(payload: unknown): PiggyBankRecord | null {
  return mapPiggyBanks({ data: [asRecord(payload).data] })[0] ?? null;
}

export function mapPiggyEvents(payload: unknown): PiggyEvent[] {
  const root = asRecord(payload);
  const data = Array.isArray(root.data) ? root.data : [];
  return data.flatMap((value) => {
    const resource = asRecord(value);
    const id = text(resource.id);
    const attributes = asRecord(resource.attributes);
    return id
      ? [
          {
            id,
            amount: text(attributes.amount),
            date:
              nullableText(attributes.date) ??
              nullableText(attributes.created_at),
            journalId: nullableText(attributes.transaction_journal_id),
          },
        ]
      : [];
  });
}

export interface PiggyDraft {
  name: string;
  targetAmount: string;
  startDate: string;
  targetDate: string;
  order: string;
  notes: string;
  objectGroupTitle: string;
  accountId: string;
  currentAmount: string;
  currencyCode: string;
}

export function validatePiggyDraft(
  draft: PiggyDraft,
  editing = false,
): {
  ok: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  if (!draft.name.trim()) errors.name = "Give the goal a name.";
  else if (draft.name.trim().length > 255)
    errors.name = "Use 255 characters or fewer.";
  if (
    !/^\d+(?:\.\d+)?$/.test(draft.targetAmount) ||
    Number(draft.targetAmount) < 0
  )
    errors.targetAmount = "Enter an amount, or 0 for no target.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.startDate))
    errors.startDate = "Enter a valid start date.";
  if (draft.targetDate && !/^\d{4}-\d{2}-\d{2}$/.test(draft.targetDate))
    errors.targetDate = "Enter a valid target date.";
  if (
    draft.startDate &&
    draft.targetDate &&
    draft.targetDate <= draft.startDate
  )
    errors.targetDate = "The target date must be after the start date.";
  if (!editing && !/^\d+$/.test(draft.accountId))
    errors.accountId = "Choose where the money is kept.";
  if (
    !/^\d+(?:\.\d+)?$/.test(draft.currentAmount) ||
    Number(draft.currentAmount) < 0
  )
    errors.currentAmount = "Enter an amount, or 0.";
  if (!/^[A-Z]{3}$/.test(draft.currencyCode))
    errors.currencyCode = "Choose a currency.";
  if (draft.order && !/^\d+$/.test(draft.order))
    errors.order = "Order must be a whole number.";
  return { ok: Object.keys(errors).length === 0, errors };
}

export function piggyPayload(
  draft: PiggyDraft,
  /** Leaves the saved money alone: that has its own action. */
  editing = false,
): Record<string, unknown> {
  return {
    name: draft.name.trim(),
    target_amount: draft.targetAmount,
    transaction_currency_code: draft.currencyCode.trim(),
    start_date: draft.startDate,
    ...(draft.targetDate || editing
      ? { target_date: draft.targetDate || null }
      : {}),
    ...(draft.order ? { order: Number(draft.order) } : {}),
    ...(draft.notes || editing ? { notes: draft.notes } : {}),
    ...(draft.objectGroupTitle
      ? { object_group_title: draft.objectGroupTitle }
      : {}),
    ...(editing
      ? {}
      : {
          accounts: [
            {
              account_id: draft.accountId,
              current_amount: draft.currentAmount || "0",
            },
          ],
        }),
  };
}

/**
 * The full account list after moving money in or out of a goal. Firefly
 * replaces the list, so every other account goes along unchanged.
 */
export function moveMoney(
  goal: Pick<PiggyBankRecord, "accounts" | "decimalPlaces">,
  accountId: string,
  change: string,
): { account_id: string; current_amount: string }[] | null {
  const own = goal.accounts.find((account) => account.accountId === accountId);
  const next = addAmounts(
    [own?.currentAmount || "0", change],
    goal.decimalPlaces,
  );
  if (next.startsWith("-")) return null;
  return [
    ...goal.accounts
      .filter((account) => account.accountId !== accountId)
      .map((account) => ({
        account_id: account.accountId,
        current_amount: account.currentAmount || "0",
      })),
    { account_id: accountId, current_amount: next },
  ];
}

export async function listPiggyBanks(
  client: ApiClient,
): Promise<PiggyBankRecord[]> {
  const response = await client.request("piggy-banks.index", {
    query: { limit: 100 },
  });
  return mapPiggyBanks(response.data);
}
export async function getPiggyBank(
  client: ApiClient,
  id: string,
): Promise<PiggyBankRecord | null> {
  const response = await client.request("piggy-banks.show", {
    pathParameters: { piggyBank: id },
  });
  return mapPiggyBank(response.data);
}
export async function getPiggyEvents(
  client: ApiClient,
  id: string,
): Promise<PiggyEvent[]> {
  const response = await client.request("piggy-banks.events", {
    pathParameters: { piggyBank: id },
    query: { limit: 100 },
  });
  return mapPiggyEvents(response.data);
}

/** Money in an account that no goal has claimed yet. */
export function freeAmount(
  balance: string,
  accountId: string,
  goals: readonly PiggyBankRecord[],
  decimalPlaces: number,
): string {
  const reserved = goals.flatMap((goal) =>
    goal.accounts
      .filter((account) => account.accountId === accountId)
      .map((account) => negate(account.currentAmount || "0")),
  );
  return addAmounts([balance, ...reserved], decimalPlaces);
}
