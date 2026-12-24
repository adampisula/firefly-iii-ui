import type { Period } from "../../lib/period.ts";
import { addDays } from "../../lib/period.ts";
import { toFeedItem, type FeedItem } from "./feed.ts";
import {
  listTransactions,
  mapTransactionList,
  type ApiClient,
  type TransactionList,
} from "./service.ts";

export interface FeedFilters {
  q: string;
  type: "" | "withdrawal" | "deposit" | "transfer";
  /** Category name, or "none" for transactions that still need one. */
  category: string;
  accountId: string;
  budget: string;
  tag: string;
}

export const NO_FILTERS: FeedFilters = {
  q: "",
  type: "",
  category: "",
  accountId: "",
  budget: "",
  tag: "",
};

export interface Feed {
  items: FeedItem[];
  total: number;
  page: number;
  pages: number;
}

export const PAGE_SIZE = 50;

const quote = (value: string) => `"${value.replaceAll('"', "")}"`;

/** Firefly's search language for the filters, or null when a plain list does. */
export function searchQuery(
  filters: FeedFilters,
  period: Period,
): string | null {
  const parts: string[] = [];
  const q = filters.q.trim();
  if (/^\d+([.,]\d+)?$/.test(q)) parts.push(`amount_is:${q.replace(",", ".")}`);
  else if (q) parts.push(q);
  if (filters.category === "none")
    parts.push("has_no_category:true -type:transfer");
  else if (filters.category)
    parts.push(`category_is:${quote(filters.category)}`);
  if (/^\d+$/.test(filters.accountId))
    parts.push(`account_id:${filters.accountId}`);
  if (filters.budget === "none")
    parts.push("has_no_budget:true type:withdrawal");
  else if (filters.budget) parts.push(`budget_is:${quote(filters.budget)}`);
  if (filters.tag) parts.push(`tag_is:${quote(filters.tag)}`);
  if (parts.length === 0) return null;
  if (filters.type) parts.push(`type:${filters.type}`);
  // Both date operators are exclusive.
  if (period.kind !== "all")
    parts.push(
      `date_after:${addDays(period.start, -1)}`,
      `date_before:${addDays(period.end, 1)}`,
    );
  return parts.join(" ");
}

/**
 * Plain words are looked for in descriptions only by Firefly, and it knows no
 * "or". So payees and notes are asked for separately. A colon or a leading
 * minus is Firefly's own search language and is passed on as it is.
 */
export function searchQueries(filters: FeedFilters, period: Period): string[] {
  const q = filters.q.trim();
  const queries = [searchQuery(filters, period)];
  if (q && !/:|(^|\s)-/.test(q) && !/^\d+([.,]\d+)?$/.test(q))
    for (const field of ["account_contains", "notes_contains"])
      queries.push(
        searchQuery({ ...filters, q: `${field}:${quote(q)}` }, period),
      );
  return queries.filter((query) => query !== null);
}

/** One page out of several searches, newest first, each payment once. */
export function mergeSearches(
  lists: readonly TransactionList[],
  page: number,
  limit: number,
): TransactionList {
  const groups = [
    ...new Map(
      lists.flatMap((list) => list.groups).map((group) => [group.id, group]),
    ).values(),
  ].sort(
    (a, b) =>
      (b.journals[0]?.date ?? "").localeCompare(a.journals[0]?.date ?? "") ||
      Number(b.id) - Number(a.id),
  );
  // Exact once everything is fetched; until then a payment that several
  // searches find further on may be counted more than once.
  const unseen = lists.reduce(
    (sum, list) => sum + Math.max(0, (list.total ?? 0) - list.groups.length),
    0,
  );
  const total = groups.length + unseen;
  return {
    ...lists[0],
    groups: groups.slice((page - 1) * limit, page * limit),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function loadFeed(
  client: ApiClient,
  filters: FeedFilters,
  period: Period,
  page = 1,
  limit = PAGE_SIZE,
): Promise<Feed> {
  const queries = searchQueries(filters, period);
  const search = async (query: string, count: number, from: number) =>
    mapTransactionList(
      (
        await client.request("transactions.search", {
          query: { query, limit: count, page: from },
        })
      ).data,
    );
  const list =
    queries.length > 1
      ? mergeSearches(
          await Promise.all(
            queries.map((query) => search(query, page * limit, 1)),
          ),
          page,
          limit,
        )
      : queries.length === 1
        ? await search(queries[0], limit, page)
        : await listTransactions(client, {
            type: filters.type || "default",
            start: period.start,
            end: period.end,
            limit,
            page,
          });
  return toFeed(list);
}

export function toFeed(list: TransactionList, accountId?: string): Feed {
  return {
    items: list.groups.flatMap((group) => toFeedItem(group, accountId) ?? []),
    total: list.total ?? list.groups.length,
    page: list.page,
    pages: list.pageCount,
  };
}

/** One account's transactions, with signs from that account's side. */
export async function loadAccountFeed(
  client: ApiClient,
  accountId: string,
  period: Period,
  page = 1,
  limit = PAGE_SIZE,
): Promise<Feed> {
  const response = await client.request("accounts.transactions", {
    pathParameters: { account: accountId },
    query: {
      type: "all",
      limit,
      page,
      ...(period.kind === "all"
        ? {}
        : { start: period.start, end: period.end }),
    },
  });
  return toFeed(mapTransactionList(response.data), accountId);
}
