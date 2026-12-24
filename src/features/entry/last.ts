import { mapTransactionList, type ApiClient } from "../transactions/service.ts";

export interface LastEntry {
  accountId: string;
  category: string;
  budgetId: string;
  billId: string;
  description: string;
}

/** The most recent transaction with a payee, to prefill the next one. */
export async function lastEntry(
  client: ApiClient,
  payee: string,
  deposit: boolean,
): Promise<LastEntry | null> {
  const name = payee.replaceAll('"', "").slice(0, 200);
  if (!name.trim()) return null;
  const response = await client.request("transactions.search", {
    query: {
      query: `${deposit ? "source" : "destination"}_account_is:"${name}"`,
      limit: 1,
    },
  });
  const group = mapTransactionList(response.data).groups[0];
  const row = group?.journals[0];
  if (!row) return null;
  return {
    accountId: deposit ? row.destinationId : row.sourceId,
    category: row.categoryName ?? "",
    budgetId: row.budgetId ?? "",
    billId: row.billId ?? "",
    description:
      row.description === name || group.journals.length > 1
        ? ""
        : row.description,
  };
}
