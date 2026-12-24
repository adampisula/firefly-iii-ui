import type { createApiClient } from "../../lib/api/client.ts";
import {
  mapTransactionList,
  type TransactionList,
} from "../transactions/service.ts";

export type ApiClient = ReturnType<typeof createApiClient>;
export interface RepetitionRecord {
  type: string;
  moment: string;
  skip: number;
  weekend: number;
}
export interface RecurrenceTransaction {
  id: string;
  description: string;
  amount: string;
  sourceId: string;
  sourceName: string;
  destinationId: string;
  destinationName: string;
  currencyCode: string;
  decimalPlaces: number;
  categoryName: string | null;
  budgetId: string | null;
}
export interface RecurrenceRecord {
  id: string;
  type: string;
  title: string;
  description: string | null;
  firstDate: string;
  latestDate: string | null;
  repeatUntil: string | null;
  nrOfRepetitions: number | null;
  applyRules: boolean;
  active: boolean;
  notes: string | null;
  repetitions: RepetitionRecord[];
  /** The next dates Firefly will create a transaction on. */
  upcoming: string[];
  transactions: RecurrenceTransaction[];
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
function bool(value: unknown, fallback = true): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function mapRecurrences(payload: unknown): RecurrenceRecord[] {
  const root = asRecord(payload);
  const data = Array.isArray(root.data) ? root.data : [];
  return data.flatMap((value) => {
    const r = asRecord(value);
    const a = asRecord(r.attributes);
    const id = text(r.id);
    const title = text(a.title);
    if (!id || !title) return [];
    const reps = Array.isArray(a.repetitions) ? a.repetitions : [];
    const txs = Array.isArray(a.transactions) ? a.transactions : [];
    return [
      {
        id,
        type: text(a.type),
        title,
        description: nullableText(a.description),
        firstDate: text(a.first_date),
        latestDate: nullableText(a.latest_date),
        repeatUntil: nullableText(a.repeat_until),
        nrOfRepetitions:
          typeof a.nr_of_repetitions === "number" ? a.nr_of_repetitions : null,
        applyRules: bool(a.apply_rules),
        active: bool(a.active),
        notes: nullableText(a.notes),
        repetitions: reps.map((item) => {
          const rep = asRecord(item);
          return {
            type: text(rep.type),
            moment: text(rep.moment),
            skip: num(rep.skip),
            weekend: num(rep.weekend),
          };
        }),
        upcoming: reps
          .flatMap((item) => {
            const dates = asRecord(item).occurrences;
            return Array.isArray(dates) ? dates.map(text) : [];
          })
          .filter(Boolean)
          .map((date) => date.slice(0, 10))
          .sort(),
        transactions: txs.map((item) => {
          const tx = asRecord(item);
          return {
            id: text(tx.id),
            description: text(tx.description),
            amount: text(tx.amount),
            sourceId: text(tx.source_id),
            sourceName: text(tx.source_name),
            destinationId: text(tx.destination_id),
            destinationName: text(tx.destination_name),
            currencyCode: text(tx.currency_code),
            decimalPlaces: num(tx.currency_decimal_places, 2),
            categoryName: nullableText(tx.category_name),
            budgetId: nullableText(tx.budget_id),
          };
        }),
      },
    ];
  });
}
export function mapRecurrence(payload: unknown): RecurrenceRecord | null {
  return mapRecurrences({ data: [asRecord(payload).data] })[0] ?? null;
}
export async function listRecurrences(
  client: ApiClient,
): Promise<RecurrenceRecord[]> {
  const r = await client.request("recurrences.index", {
    query: { limit: 100 },
  });
  return mapRecurrences(r.data);
}
export async function getRecurrence(
  client: ApiClient,
  id: string,
): Promise<RecurrenceRecord | null> {
  const r = await client.request("recurrences.show", {
    pathParameters: { recurrence: id },
  });
  return mapRecurrence(r.data);
}
export async function recurrenceTransactions(
  client: ApiClient,
  id: string,
  page = 1,
): Promise<TransactionList> {
  const r = await client.request("recurrences.transactions", {
    pathParameters: { recurrence: id },
    query: { limit: 25, page },
  });
  return mapTransactionList(r.data);
}

export const REPEATS = [
  { value: "daily", label: "Every day" },
  { value: "weekly", label: "Every week" },
  { value: "monthly", label: "Every month, same date" },
  { value: "ndom", label: "Every month, same weekday" },
  { value: "yearly", label: "Every year" },
] as const;

export interface RecurrenceDraft {
  type: string;
  title: string;
  amount: string;
  /** The user's own account. */
  accountId: string;
  /** The payee or payer; for a transfer the other account's id. */
  payee: string;
  toAccountId: string;
  currencyCode: string;
  category: string;
  budgetId: string;
  firstDate: string;
  repeats: string;
  skip: string;
  until: string;
  applyRules: boolean;
  active: boolean;
  notes: string;
}

/** What Firefly needs to know beyond "weekly": which day, from the date. */
export function momentFor(repeats: string, date: string): string {
  const day = new Date(`${date}T00:00:00Z`);
  const weekday = day.getUTCDay() || 7;
  if (repeats === "weekly") return String(weekday);
  if (repeats === "monthly") return String(day.getUTCDate());
  if (repeats === "ndom")
    return `${Math.ceil(day.getUTCDate() / 7)},${weekday}`;
  return repeats === "yearly" ? date : "";
}

/** "Every month", "Every 2 weeks". */
export function repeatLabel(recurrence: RecurrenceRecord): string {
  const rep = recurrence.repetitions[0];
  if (!rep) return "Does not repeat";
  const unit =
    { daily: "day", weekly: "week", yearly: "year" }[rep.type] ?? "month";
  return rep.skip > 0 ? `Every ${rep.skip + 1} ${unit}s` : `Every ${unit}`;
}

export function validateRecurrenceDraft(draft: RecurrenceDraft): {
  ok: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (!["withdrawal", "deposit", "transfer"].includes(draft.type))
    errors.type = "Choose what kind this is.";
  if (!draft.title.trim()) errors.title = "Give it a name.";
  if (!/^\d+(?:\.\d+)?$/.test(draft.amount) || Number(draft.amount) <= 0)
    errors.amount = "Enter an amount above zero.";
  if (!/^\d+$/.test(draft.accountId)) errors.accountId = "Choose an account.";
  if (draft.type === "transfer") {
    if (!/^\d+$/.test(draft.toAccountId))
      errors.toAccountId = "Choose where the money goes.";
    else if (draft.toAccountId === draft.accountId)
      errors.toAccountId = "Choose two different accounts.";
  } else if (!draft.payee.trim())
    errors.payee =
      draft.type === "deposit" ? "Enter who pays you." : "Enter who you pay.";
  if (!isDate(draft.firstDate)) errors.firstDate = "Enter a date.";
  if (!REPEATS.some((item) => item.value === draft.repeats))
    errors.repeats = "Choose how often.";
  if (draft.skip && !/^([12]?\d|3[01])$/.test(draft.skip))
    errors.skip = "Enter a number from 0 to 31.";
  if (draft.until && (!isDate(draft.until) || draft.until <= draft.firstDate))
    errors.until = "Enter a date after the first one.";
  return { ok: Object.keys(errors).length === 0, errors };
}

/** Recurrences accept ids only, so names are looked up before this. */
export function recurrencePayload(
  draft: RecurrenceDraft,
  ids: { other: string; category: string | null },
  existing?: RecurrenceRecord,
): Record<string, unknown> {
  const incoming = draft.type === "deposit";
  // Sending an end date, even the same one, resets a repetition count.
  const untilChanged =
    !existing || (existing.repeatUntil?.slice(0, 10) ?? "") !== draft.until;
  const rep = existing?.repetitions[0];
  // Keep a moment set elsewhere (say, the 31st) unless the rhythm changed.
  const same =
    rep?.type === draft.repeats &&
    existing?.firstDate.slice(0, 10) === draft.firstDate;
  return {
    ...(existing ? {} : { type: draft.type }),
    title: draft.title.trim(),
    first_date: draft.firstDate,
    ...(untilChanged ? { repeat_until: draft.until || null } : {}),
    apply_rules: draft.applyRules,
    active: draft.active,
    ...(draft.notes || existing ? { notes: draft.notes } : {}),
    ...(existing && existing.repetitions.length > 1
      ? {}
      : {
          repetitions: [
            {
              type: draft.repeats,
              moment: same
                ? rep.moment
                : momentFor(draft.repeats, draft.firstDate),
              skip: Number(draft.skip || 0),
              weekend: rep?.weekend || 1,
            },
          ],
        }),
    ...(existing && existing.transactions.length > 1
      ? {}
      : {
          transactions: [
            {
              ...(existing?.transactions[0]?.id
                ? { id: existing.transactions[0].id }
                : {}),
              description: draft.title.trim(),
              amount: draft.amount,
              currency_code: draft.currencyCode,
              source_id: incoming ? ids.other : draft.accountId,
              destination_id: incoming ? draft.accountId : ids.other,
              category_id: ids.category,
              budget_id: draft.budgetId || null,
            },
          ],
        }),
  };
}

/** The user's side and the other side, for display. */
export function recurrenceParties(recurrence: RecurrenceRecord): string {
  const line = recurrence.transactions[0];
  if (!line) return "";
  if (recurrence.type === "transfer")
    return `${line.sourceName} → ${line.destinationName}`;
  return recurrence.type === "deposit" ? line.sourceName : line.destinationName;
}
