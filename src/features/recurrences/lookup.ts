import type { ApiClient } from "./service.ts";

/** The id behind a typed name; an unknown name becomes a new record. */
export async function idFor(
  client: ApiClient,
  name: string,
  kind: "expense" | "revenue" | "category",
): Promise<string> {
  const wanted = name.trim();
  const found =
    kind === "category"
      ? await client.request("autocomplete.categories", {
          query: { query: wanted, limit: 50 },
        })
      : await client.request("autocomplete.accounts", {
          query: {
            query: wanted,
            limit: 50,
            types: kind === "expense" ? "Expense account" : "Revenue account",
          },
        });
  const matches = Array.isArray(found.data)
    ? (found.data as { id?: unknown; name?: unknown }[])
    : [];
  const match = matches.find(
    (item) => String(item.name).toLowerCase() === wanted.toLowerCase(),
  );
  if (match) return String(match.id);
  const created =
    kind === "category"
      ? await client.request("categories.store", { body: { name: wanted } })
      : await client.request("accounts.store", {
          body: { name: wanted, type: kind },
        });
  const id = (created.data as { data?: { id?: unknown } } | null)?.data?.id;
  return typeof id === "string" ? id : "";
}
