import type { Period } from "../../lib/period.ts";
import { getSummary, type ApiClient, type MoneyValue } from "./service.ts";

export interface MonthTotals {
  period: Period;
  /** Currency code → kind → amount. Currencies are never added together. */
  byCurrency: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

export function groupSummary(
  summary: Record<string, MoneyValue>,
): MonthTotals["byCurrency"] {
  const result: Record<string, Record<string, string>> = {};
  for (const [key, entry] of Object.entries(summary)) {
    const match = /^(.+)-in-([A-Z0-9]{3,})$/.exec(key);
    if (match) (result[match[2]] ??= {})[match[1]] = entry.value;
  }
  return result;
}

export async function loadMonths(
  client: ApiClient,
  periods: readonly Period[],
  today: string,
): Promise<MonthTotals[]> {
  return Promise.all(
    periods.map(async (period) => ({
      period,
      byCurrency: groupSummary(
        await getSummary(
          client,
          period.start,
          // Net worth is reported for the end date: not in the future.
          period.current && period.end > today ? today : period.end,
        ),
      ),
    })),
  );
}

export interface PrimaryCurrency {
  code: string;
  decimalPlaces: number;
}

export async function getPrimaryCurrency(
  client: ApiClient,
): Promise<PrimaryCurrency> {
  const response = await client.request<{
    data?: { attributes?: { code?: string; decimal_places?: number } };
  }>("currencies.show.primary");
  const attributes = response.data?.data?.attributes;
  return {
    code: attributes?.code ?? "EUR",
    decimalPlaces: attributes?.decimal_places ?? 2,
  };
}
