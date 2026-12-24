import { mapAccountList } from "../accounts/service.ts";
import { mapCurrencyOptions, type ApiClient } from "../transactions/service.ts";
import type { EntryOptions } from "./draft.ts";

/** Everything the transaction form offers as a choice. */
function names(payload: unknown, key = "name"): { id: string; name: string }[] {
  const data = (payload as { data?: unknown })?.data;
  if (!Array.isArray(data)) return [];
  return data
    .flatMap((entry) => {
      const resource = entry as {
        id?: unknown;
        attributes?: Record<string, unknown>;
      };
      const name = resource.attributes?.[key];
      return typeof resource.id === "string" &&
        typeof name === "string" &&
        resource.attributes?.active !== false
        ? [{ id: resource.id, name }]
        : [];
    })
    .sort((left, right) => left.name.localeCompare(right.name));
}

export async function loadEntryOptions(
  client: ApiClient,
  today: string,
): Promise<EntryOptions> {
  const query = { limit: 1000 };
  const [accounts, categories, budgets, bills, tags, currencies] =
    await Promise.all([
      client.request("accounts.index", { query }),
      client.request("categories.index", { query }),
      client.request("budgets.index", { query }),
      client.request("bills.index", { query }),
      client.request("tags.index", { query }),
      client.request("currencies.index", { query }),
    ]);
  const all = mapAccountList(accounts.data).accounts.filter(
    (account) => account.active,
  );
  const roles = ["defaultAsset", "sharedAsset", "ccAsset", "cashWalletAsset"];
  const rank = (role: string | null) => {
    const index = roles.indexOf(role ?? "");
    return index < 0 ? roles.length : index;
  };
  const loans = all.filter((account) => account.type === "liability");
  const others = (type: string) =>
    [...all.filter((account) => account.type === type), ...loans]
      .map(({ id, name }) => ({ id, name }))
      .sort((left, right) => left.name.localeCompare(right.name));
  const enabled = new Set(
    (
      (currencies.data as { data?: { attributes?: Record<string, unknown> }[] })
        .data ?? []
    )
      .filter((entry) => entry.attributes?.enabled === true)
      .map((entry) => String(entry.attributes?.code)),
  );
  return {
    accounts: [...all.filter((account) => account.type === "asset"), ...loans]
      .sort(
        (left, right) =>
          Number(left.type === "liability") -
            Number(right.type === "liability") ||
          rank(left.role) - rank(right.role) ||
          left.name.localeCompare(right.name),
      )
      .map((account) => ({
        id: account.id,
        name: account.name,
        type: account.type,
        role: account.role,
        balance: account.currentBalance,
        currencyCode: account.currencyCode,
        decimalPlaces: account.decimalPlaces,
      })),
    payees: others("expense"),
    payers: others("revenue"),
    categories: names(categories.data).map((item) => item.name),
    budgets: names(budgets.data),
    bills: names(bills.data),
    tags: names(tags.data, "tag").map((item) => item.name),
    currencies: mapCurrencyOptions(currencies.data).filter((currency) =>
      enabled.has(currency.code),
    ),
    today,
  };
}
