import type { createApiClient } from "../../lib/api/client.ts";

export type ApiClient = ReturnType<typeof createApiClient>;
export interface MoneyValue {
  value: string;
  currencyCode: string;
  decimalPlaces: number;
  title?: string;
  currencySymbol?: string;
  subTitle?: string;
  noAvailableBudgets?: boolean;
}
export interface ChartPoint {
  id?: string;
  label: string;
  value: string;
  currencyCode: string;
  decimalPlaces: number;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}
function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}
function num(value: unknown, fallback = 2): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function mapSummary(payload: unknown): Record<string, MoneyValue> {
  const root = asRecord(payload);
  const result: Record<string, MoneyValue> = {};
  const entries: { key: string; value: unknown }[] = [];
  if (Array.isArray(root.data)) {
    for (const value of root.data) {
      const item = asRecord(value);
      const key = text(item.key);
      if (key) entries.push({ key, value: item });
    }
  } else if (typeof root.data === "object" && root.data !== null) {
    for (const [key, value] of Object.entries(root.data))
      entries.push({ key, value });
  }
  for (const [key, value] of Object.entries(root)) {
    if (key !== "data") entries.push({ key, value });
  }
  for (const { key, value } of entries) {
    const item = asRecord(value);
    const raw = item.monetary_value ?? item.value;
    if (typeof raw !== "string" && typeof raw !== "number") continue;
    result[key] = {
      value: String(raw),
      currencyCode: text(item.currency_code),
      decimalPlaces: num(item.currency_decimal_places),
      title: text(item.title),
      currencySymbol: text(item.currency_symbol),
      subTitle: text(item.sub_title),
      noAvailableBudgets: item.no_available_budgets === true,
    };
  }
  return result;
}

export function mapChart(payload: unknown): ChartPoint[] {
  const root = asRecord(payload);
  const data = Array.isArray(root.data)
    ? root.data
    : Array.isArray(payload)
      ? payload
      : [];
  return data.flatMap((value) => {
    const item = asRecord(value);
    const label = text(item.label) || text(item.period) || text(item.date);
    const raw =
      item.balance ?? item.amount ?? item.value ?? item.monetary_value;
    if (!label || raw === undefined || raw === null) return [];
    return [
      {
        label,
        value: String(raw),
        currencyCode: text(item.currency_code),
        decimalPlaces: num(item.currency_decimal_places),
      },
    ];
  });
}

export function mapInsights(payload: unknown): ChartPoint[] {
  const root = asRecord(payload);
  const data = Array.isArray(root.data)
    ? root.data
    : Array.isArray(payload)
      ? payload
      : [];
  return data.flatMap((value) => {
    const item = asRecord(value);
    // Totals have no name; the rest are { id, name, difference, ... }.
    const label =
      text(item.name) || text(item.title) || text(item.key) || "Total";
    const raw = (item.difference ??
      item.monetary_value ??
      item.amount ??
      item.value) as unknown;
    if (!label || raw === undefined || raw === null) return [];
    return [
      {
        id: text(item.id),
        label,
        value: String(raw),
        currencyCode: text(item.currency_code),
        decimalPlaces: num(item.currency_decimal_places),
      },
    ];
  });
}

export async function getSummary(
  client: ApiClient,
  start: string,
  end: string,
): Promise<Record<string, MoneyValue>> {
  const response = await client.request("summary.basic", {
    query: { start, end },
  });
  return mapSummary(response.data);
}

export type InsightOperation =
  | "insight.expense.expense"
  | "insight.expense.asset"
  | "insight.expense.total"
  | "insight.expense.bill"
  | "insight.expense.no-bill"
  | "insight.expense.subscription"
  | "insight.expense.no-subscription"
  | "insight.expense.budget"
  | "insight.expense.no-budget"
  | "insight.expense.category"
  | "insight.expense.no-category"
  | "insight.expense.tag"
  | "insight.expense.no-tag"
  | "insight.income.revenue"
  | "insight.income.asset"
  | "insight.income.total"
  | "insight.income.category"
  | "insight.income.no-category"
  | "insight.income.tag"
  | "insight.income.no-tag"
  | "insight.transfer.asset"
  | "insight.transfer.category"
  | "insight.transfer.no-category"
  | "insight.transfer.tag"
  | "insight.transfer.no-tag"
  | "insight.transfer.total";

export async function getInsight(
  client: ApiClient,
  operation: InsightOperation,
  start: string,
  end: string,
): Promise<ChartPoint[]> {
  const response = await client.request(operation, { query: { start, end } });
  return mapInsights(response.data);
}
