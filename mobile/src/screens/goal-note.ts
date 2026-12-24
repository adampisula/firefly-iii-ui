import type { PiggyBankRecord } from "../../../src/features/piggy-banks/service.ts";
import { roundDecimal } from "../../../src/lib/finance/decimal.ts";
import { resolvePeriod } from "../../../src/lib/period.ts";
import { today } from "@/lib/today";
import type { useMoneyText } from "@/ui/kit";

export function goalNote(
  goal: PiggyBankRecord,
  money: ReturnType<typeof useMoneyText>,
): string {
  if (goal.leftToSave && !/[1-9]/.test(goal.leftToSave)) return "You made it";
  if (!goal.targetDate) return "No target date";
  const by = resolvePeriod(goal.targetDate.slice(0, 7), today()).label;
  return goal.savePerMonth && /[1-9]/.test(goal.savePerMonth)
    ? `${money(roundDecimal(goal.savePerMonth, goal.decimalPlaces), goal.currencyCode, goal.decimalPlaces)} a month to reach it by ${by}`
    : `By ${by}`;
}
