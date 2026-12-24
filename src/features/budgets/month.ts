import { addAmounts, negate } from "../../lib/finance/decimal.ts";
import { daysBetween, type Period } from "../../lib/period.ts";
import {
  listBudgets,
  listLimitsInRange,
  type ApiClient,
  type BudgetLimit,
  type BudgetRecord,
} from "./service.ts";

export interface BudgetLine {
  budget: BudgetRecord;
  limit: BudgetLimit | null;
  spent: string;
  left: string | null;
  currencyCode: string;
  decimalPlaces: number;
  /** Spent divided by the limit; null without a limit. */
  ratio: number | null;
}

/** How far into the month we are, 0–1, or null when it is not running. */
export function monthPace(period: Period, today: string): number | null {
  if (!period.current || period.kind !== "month") return null;
  const days = daysBetween(period.start, period.end) + 1;
  return (daysBetween(period.start, today) + 1) / days;
}

export function budgetTone(
  ratio: number | null,
  pace: number | null,
): "warn" | "bad" | undefined {
  if (ratio === null) return undefined;
  if (ratio > 1) return "bad";
  return pace !== null && ratio > 0.5 && ratio > pace + 0.12
    ? "warn"
    : undefined;
}

export function budgetLines(
  budgets: readonly BudgetRecord[],
  limits: readonly BudgetLimit[],
  period: Period,
): BudgetLine[] {
  return budgets
    .filter((budget) => budget.active)
    .map((budget) => {
      const own = limits.filter((limit) => limit.budgetId === budget.id);
      // Prefer the limit for exactly this month over a longer overlapping one.
      const limit =
        own.find(
          (item) => item.start === period.start && item.end === period.end,
        ) ??
        own[0] ??
        null;
      const currencyCode =
        limit?.currencyCode ??
        budget.spent[0]?.currencyCode ??
        budget.currencyCode;
      const spentEntry = budget.spent.find(
        (item) => item.currencyCode === currencyCode,
      );
      const decimalPlaces =
        limit?.decimalPlaces ??
        spentEntry?.decimalPlaces ??
        budget.decimalPlaces;
      const spent = limit
        ? limit.spent
        : spentEntry
          ? negate(spentEntry.sum)
          : "0";
      const amount = Number(limit?.amount);
      return {
        budget,
        limit,
        spent,
        left: limit
          ? addAmounts([limit.amount, negate(spent)], decimalPlaces)
          : null,
        currencyCode,
        decimalPlaces,
        ratio: limit
          ? amount > 0
            ? Number(spent) / amount
            : Number(spent) > 0
              ? 2
              : 0
          : null,
      };
    });
}

export async function loadBudgetMonth(
  client: ApiClient,
  period: Period,
): Promise<BudgetLine[]> {
  const [budgets, limits] = await Promise.all([
    listBudgets(client, period.start, period.end),
    listLimitsInRange(client, period.start, period.end),
  ]);
  return budgetLines(budgets, limits, period);
}
