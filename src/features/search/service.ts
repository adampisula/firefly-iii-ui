import type { createApiClient } from "../../lib/api/client.ts";

export type ApiClient = ReturnType<typeof createApiClient>;

export interface AccountSearchResult {
  id: string;
  name: string;
  type: string;
  role: string | null;
  active: boolean;
  currencyCode: string;
  decimalPlaces: number;
  currentBalance: string;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function numberValue(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function mapAccountSearch(payload: unknown): AccountSearchResult[] {
  const root = asRecord(payload);
  const data = Array.isArray(root.data) ? root.data : [];
  return data.flatMap((value) => {
    const resource = asRecord(value);
    const id = text(resource.id);
    const attributes = asRecord(resource.attributes);
    const name = text(attributes.name);
    if (!id || !name) return [];
    return [
      {
        id,
        name,
        type: text(attributes.type),
        role: text(attributes.account_role) || null,
        active: attributes.active !== false,
        currencyCode: text(attributes.currency_code),
        decimalPlaces: numberValue(attributes.currency_decimal_places, 2),
        currentBalance: text(attributes.current_balance),
      },
    ];
  });
}

export async function searchAccounts(
  client: ApiClient,
  query: string,
  field = "all",
  type = "all",
): Promise<AccountSearchResult[]> {
  const response = await client.request("search.accounts", {
    query: { query, field, type },
  });
  return mapAccountSearch(response.data);
}
