import { addAmounts, negate } from "../../lib/finance/decimal.ts";
import { addDays } from "../../lib/period.ts";
import { toFeedItem, type FeedItem } from "../transactions/feed.ts";
import { mapTransactionList } from "../transactions/service.ts";
import type { ApiClient } from "./service.ts";

const LIMIT = 300;

/** Transactions up to a date that were never checked against a statement. */
export async function loadUnreconciled(
  client: ApiClient,
  accountId: string,
  date: string,
): Promise<{ items: FeedItem[]; total: number }> {
  const response = await client.request("transactions.search", {
    query: {
      query: `account_id:${accountId} reconciled:false date_before:${addDays(date, 1)}`,
      limit: LIMIT,
      page: 1,
    },
  });
  const list = mapTransactionList(response.data);
  return {
    items: list.groups.flatMap((group) => toFeedItem(group, accountId) ?? []),
    total: list.total ?? list.groups.length,
  };
}

/** The amount as it hit this account, also for payments from abroad. */
export function amountInAccount(item: FeedItem, currency: string): string {
  if (item.currencyCode === currency || item.foreign?.currencyCode !== currency)
    return item.amount;
  return item.amount.startsWith("-")
    ? negate(item.foreign.amount)
    : item.foreign.amount;
}

/**
 * What the bank should show once the ticked transactions are counted: the
 * full balance without everything that is still unticked.
 */
export function clearedBalance(
  balance: string,
  unticked: readonly string[],
  decimalPlaces: number,
): string {
  return addAmounts([balance, ...unticked.map(negate)], decimalPlaces);
}
