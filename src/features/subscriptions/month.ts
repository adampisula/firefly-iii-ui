import { addDays, type Period } from "../../lib/period.ts";
import type { BillRecord } from "./service.ts";

export type BillState = "paid" | "late" | "due" | "later";

export interface BillDue {
  key: string;
  bill: BillRecord;
  date: string;
  state: BillState;
  amount: string;
  currencyCode: string;
  /** The transaction that paid it. */
  groupId: string | null;
}

/**
 * One line per expected or made payment in the period. Firefly's expected
 * dates can include ones already covered: only those after the last payment
 * are still open.
 */
export function billsInPeriod(
  bills: readonly BillRecord[],
  period: Period,
  today: string,
): BillDue[] {
  const within = (date: string) => date >= period.start && date <= period.end;
  return bills
    .filter((bill) => bill.active)
    .flatMap((bill) => {
      const paid = bill.paidDates
        .filter((payment) => within(payment.date.slice(0, 10)))
        .sort((left, right) => left.date.localeCompare(right.date))
        .map(
          (payment): BillDue => ({
            key: `${bill.id}-paid-${payment.groupId}`,
            bill,
            date: payment.date.slice(0, 10),
            state: "paid",
            amount: payment.amount.replace("-", ""),
            currencyCode: payment.currencyCode || bill.currencyCode,
            groupId: payment.groupId,
          }),
        );
      const last = paid[paid.length - 1]?.date ?? "";
      const open = [...new Set(bill.payDates.map((date) => date.slice(0, 10)))]
        .filter((date) => within(date) && date > last)
        .sort()
        .map(
          (date): BillDue => ({
            key: `${bill.id}-${date}`,
            bill,
            date,
            state:
              date < today
                ? "late"
                : date <= addDays(today, 7)
                  ? "due"
                  : "later",
            amount: bill.amountAvg || bill.amountMax,
            currencyCode: bill.currencyCode,
            groupId: null,
          }),
        );
      return [...paid, ...open];
    })
    .sort(
      (left, right) =>
        left.date.localeCompare(right.date) ||
        left.bill.name.localeCompare(right.bill.name),
    );
}
