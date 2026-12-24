import { absolute, addAmounts } from "../../lib/finance/decimal.ts";
import type { Period } from "../../lib/period.ts";
import {
  getInsight,
  type ApiClient,
  type ChartPoint,
  type InsightOperation,
} from "./service.ts";

export type Side = "expense" | "income";

export interface Grouping {
  key: string;
  label: string;
  /** Name for money that belongs to none of them. */
  none?: string;
  operation: Partial<Record<Side, InsightOperation>>;
  rest?: Partial<Record<Side, InsightOperation>>;
  href: (id: string, name: string) => string;
}

export const GROUPINGS: readonly Grouping[] = [
  {
    key: "category",
    label: "Category",
    none: "No category",
    operation: {
      expense: "insight.expense.category",
      income: "insight.income.category",
    },
    rest: {
      expense: "insight.expense.no-category",
      income: "insight.income.no-category",
    },
    href: (id) => `/categories/${id}`,
  },
  {
    key: "party",
    label: "Payee",
    operation: {
      expense: "insight.expense.expense",
      income: "insight.income.revenue",
    },
    href: (id) => `/accounts/${id}`,
  },
  {
    key: "budget",
    label: "Budget",
    none: "No budget",
    operation: { expense: "insight.expense.budget" },
    rest: { expense: "insight.expense.no-budget" },
    href: (id) => `/budgets/${id}`,
  },
  {
    key: "tag",
    label: "Tag",
    none: "No tag",
    operation: { expense: "insight.expense.tag", income: "insight.income.tag" },
    rest: {
      expense: "insight.expense.no-tag",
      income: "insight.income.no-tag",
    },
    href: (_id, name) => `/tags/${encodeURIComponent(name)}`,
  },
  {
    key: "account",
    label: "Account",
    operation: {
      expense: "insight.expense.asset",
      income: "insight.income.asset",
    },
    href: (id) => `/accounts/${id}`,
  },
];

export interface BreakdownRow {
  id: string | null;
  name: string;
  amount: string;
  /** Same thing in the period before; null when nothing was there. */
  before: string | null;
}

/** Largest first, one currency only, compared with the period before. */
export function breakdownRows(
  now: readonly ChartPoint[],
  before: readonly ChartPoint[],
  currency: string,
): BreakdownRow[] {
  const own = (points: readonly ChartPoint[]) =>
    points.filter((point) => point.currencyCode === currency);
  const earlier = new Map(
    own(before).map((point) => [point.id ?? point.label, point.value]),
  );
  return own(now)
    .map((point) => {
      const previous = earlier.get(point.id ?? point.label);
      return {
        id: point.id ?? null,
        name: point.label,
        amount: absolute(point.value),
        before: previous === undefined ? null : absolute(previous),
      };
    })
    .filter((row) => /[1-9]/.test(row.amount))
    .sort((left, right) => Number(right.amount) - Number(left.amount));
}

/** "+12%", "−40%", or null when there is nothing sensible to compare. */
export function changePercent(
  now: string,
  before: string | null,
): number | null {
  const base = Number(before);
  if (!before || base <= 0) return null;
  return Math.round(((Number(now) - base) / base) * 100);
}

export async function loadBreakdown(
  client: ApiClient,
  grouping: Grouping,
  side: Side,
  period: Period,
): Promise<ChartPoint[]> {
  const read = (operation: InsightOperation | undefined) =>
    operation
      ? getInsight(client, operation, period.start, period.end)
      : Promise.resolve([]);
  const [named, rest] = await Promise.all([
    read(grouping.operation[side]),
    read(grouping.rest?.[side]),
  ]);
  return [
    ...named,
    ...rest.map((point) => ({
      ...point,
      id: undefined,
      label: grouping.none ?? "Other",
    })),
  ];
}

export function total(rows: readonly BreakdownRow[], places: number): string {
  return addAmounts(
    rows.map((row) => row.amount),
    places,
  );
}
