import {
  addAmounts,
  decimalToUnits,
  negate,
  roundDecimal,
  unitsToDecimal,
} from "../../../src/lib/finance/decimal.ts";
import { addDays, daysBetween, type Period } from "../../../src/lib/period.ts";
import type { BudgetLine } from "../../../src/features/budgets/month.ts";
import type { BillDue } from "../../../src/features/subscriptions/month.ts";

export interface BudgetTotal {
  code: string;
  places: number;
  limit: string;
  spent: string;
  left: string;
  /** What can still go out each day, today included. Null when over. */
  perDay: string | null;
  daysLeft: number;
}

/** All limits of one currency together. Currencies are never mixed. */
export function budgetTotal(
  lines: readonly BudgetLine[],
  code: string,
  period: Period,
  today: string,
): BudgetTotal | null {
  const own = lines.filter((line) => line.limit && line.currencyCode === code);
  if (own.length === 0) return null;
  const places = own[0].decimalPlaces;
  const limit = addAmounts(
    own.map((line) => line.limit?.amount ?? "0"),
    places,
  );
  const spent = addAmounts(
    own.map((line) => line.spent),
    places,
  );
  const left = addAmounts([limit, negate(spent)], places);
  const daysLeft = period.current ? daysBetween(today, period.end) + 1 : 0;
  const units = decimalToUnits(left, places);
  return {
    code,
    places,
    limit,
    spent,
    left,
    daysLeft,
    // Rounded down: never suggest more than there is.
    perDay:
      units > 0n && daysLeft > 0
        ? unitsToDecimal(units / BigInt(daysLeft), places)
        : null,
  };
}

/** The currency with most budgets, when the main one has none. */
export function budgetCurrency(
  lines: readonly BudgetLine[],
  primary: string,
): string {
  const codes = lines.flatMap((line) =>
    line.limit ? [line.currencyCode] : [],
  );
  if (codes.length === 0 || codes.includes(primary)) return primary;
  return codes.sort(
    (left, right) =>
      codes.filter((code) => code === right).length -
      codes.filter((code) => code === left).length,
  )[0];
}

export interface BillTotals {
  code: string;
  places: number;
  open: string;
  paid: string;
  all: string;
}

export function billTotals(
  due: readonly BillDue[],
  primary: string,
): BillTotals | null {
  const code = due.some((item) => item.currencyCode === primary)
    ? primary
    : due[0]?.currencyCode;
  if (!code) return null;
  const own = due.filter((item) => item.currencyCode === code);
  const places = own[0].bill.decimalPlaces;
  const sum = (paid: boolean) =>
    addAmounts(
      own
        .filter((item) => (item.state === "paid") === paid)
        .map((item) => roundDecimal(item.amount || "0", places)),
      places,
    );
  const [open, paid] = [sum(false), sum(true)];
  return { code, places, open, paid, all: addAmounts([open, paid], places) };
}

export function ratioOf(part: string, whole: string): number {
  const total = Number(whole);
  return total > 0 ? Number(part) / total : 0;
}

export interface Reminder {
  id: string;
  /** Local date and hour the phone should show it. */
  date: string;
  title: string;
  body: string;
}

/** No amounts in here: these show on a locked screen. */
export function planReminders(
  due: readonly BillDue[],
  today: string,
  hour: number,
  days: number,
  limit = 30,
): Reminder[] {
  return due
    .filter((item) => item.state !== "paid")
    .map((item) => ({ item, date: addDays(item.date, -days) }))
    .filter(({ date }) => date > today || (date === today && hour < 9))
    .sort((left, right) => left.date.localeCompare(right.date))
    .slice(0, limit)
    .map(({ item, date }) => ({
      id: item.key,
      date,
      title:
        days === 0
          ? `${item.bill.name} is due today`
          : days === 1
            ? `${item.bill.name} is due tomorrow`
            : `${item.bill.name} is due in ${days} days`,
      body: "Open Firefly to see what is left this month.",
    }));
}
