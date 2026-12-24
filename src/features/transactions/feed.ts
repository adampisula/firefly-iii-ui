import { addAmounts, absolute, negate } from "../../lib/finance/decimal.ts";
import type { TransactionGroupView } from "./service.ts";

/** One line in a transaction list: a whole group, splits added up. */
export interface FeedItem {
  id: string;
  title: string;
  date: string;
  type: string;
  /** Signed from the owner's view: spending is negative. */
  amount: string;
  currencyCode: string;
  decimalPlaces: number;
  foreign: {
    amount: string;
    currencyCode: string;
    decimalPlaces: number;
  } | null;
  /** "Albert Heijn", or "Checking → Savings" for a transfer. */
  party: string;
  account: string;
  category: string | null;
  budget: string | null;
  bill: string | null;
  tags: readonly string[];
  splits: number;
  reconciled: boolean;
}

function shared(values: readonly (string | null)[]): string | null {
  const unique = new Set(values);
  return unique.size === 1 ? values[0] : null;
}

export function toFeedItem(
  group: TransactionGroupView,
  /** Show the sign from this account's side. */
  accountId?: string,
): FeedItem | null {
  const first = group.journals[0];
  if (!first) return null;
  const same = group.journals.filter(
    (row) => row.currencyCode === first.currencyCode,
  );
  const total = addAmounts(
    same.map((row) => absolute(row.amount)),
    first.decimalPlaces,
  );
  const incoming = accountId
    ? first.destinationId === accountId
    : first.type === "deposit" ||
      (first.type === "opening balance" && first.destinationType === "asset");
  const neutral = first.type === "transfer" && !accountId;
  const transfer = first.type === "transfer";
  const own = first.type === "deposit" ? "destinationName" : "sourceName";
  return {
    id: group.id,
    title: group.title || first.description,
    date: first.date.slice(0, 10),
    type: first.type,
    amount: incoming || neutral ? total : negate(total),
    currencyCode: first.currencyCode,
    decimalPlaces: first.decimalPlaces,
    foreign:
      first.foreignAmount && first.foreignCurrencyCode && same.length === 1
        ? {
            amount: absolute(first.foreignAmount),
            currencyCode: first.foreignCurrencyCode,
            decimalPlaces: first.foreignDecimalPlaces,
          }
        : null,
    party: transfer
      ? `${first.sourceName} → ${first.destinationName}`
      : first.type === "deposit"
        ? first.sourceName
        : (shared(group.journals.map((row) => row.destinationName)) ??
          "Several payees"),
    account: transfer ? "" : first[own],
    category: shared(group.journals.map((row) => row.categoryName)),
    budget: shared(group.journals.map((row) => row.budgetName)),
    bill: first.billName,
    tags: [...new Set(group.journals.flatMap((row) => row.tags))],
    splits: group.journals.length,
    reconciled: group.journals.every((row) => row.reconciled),
  };
}
