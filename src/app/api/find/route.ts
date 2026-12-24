import type { NextRequest } from "next/server";
import { respond } from "@/features/entry/route-guard";
import { mapTransactionList } from "@/features/transactions/service";
import { toFeedItem } from "@/features/transactions/feed";

export const dynamic = "force-dynamic";

function named(payload: unknown): { id: string; name: string; type: string }[] {
  if (!Array.isArray(payload)) return [];
  return payload.flatMap((entry) => {
    const item = entry as { id?: unknown; name?: unknown; type?: unknown };
    return typeof item.name === "string" && item.id !== undefined
      ? [
          {
            id: String(item.id),
            name: item.name,
            type: typeof item.type === "string" ? item.type : "",
          },
        ]
      : [];
  });
}

/** Command palette search across the things people jump to. */
export function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get("q") ?? "")
    .trim()
    .slice(0, 100);
  return respond(async (client) => {
    if (query.length < 2)
      return { transactions: [], accounts: [], categories: [], budgets: [] };
    const lookup = { query, limit: 5 };
    const [transactions, accounts, categories, budgets] = await Promise.all([
      client
        .request("transactions.search", { query: { query, limit: 6 } })
        .then((response) =>
          mapTransactionList(response.data).groups.flatMap(
            (group) => toFeedItem(group) ?? [],
          ),
        )
        .catch(() => []),
      client
        .request("autocomplete.accounts", { query: lookup })
        .then((response) => named(response.data))
        .catch(() => []),
      client
        .request("autocomplete.categories", { query: lookup })
        .then((response) => named(response.data))
        .catch(() => []),
      client
        .request("autocomplete.budgets", { query: lookup })
        .then((response) => named(response.data))
        .catch(() => []),
    ]);
    return { transactions, accounts, categories, budgets };
  });
}
