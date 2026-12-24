import Link from "next/link";
import { AddButton } from "@/components/kit/add-button";
import { categoryIcon } from "@/components/kit/page";
import { Icon } from "@/components/ui/icon";
import { MoneyDisplay } from "@/components/kit/money";
import { tidyAmount } from "@/lib/finance/decimal";
import { friendlyDay, relativeDays } from "@/lib/period";
import type { BillDue } from "./month";

export function BillRow({
  due,
  today,
  record = false,
}: {
  due: BillDue;
  today: string;
  /** Offer to add the payment by hand. */
  record?: boolean;
}) {
  const estimate =
    due.state !== "paid" && due.bill.amountMin !== due.bill.amountMax;
  return (
    <li className="k-item">
      <span
        className="k-ico"
        aria-hidden="true"
        data-tone={
          due.state === "paid"
            ? "accent"
            : due.state === "late"
              ? "warn"
              : undefined
        }
      >
        <Icon
          name={
            due.state === "paid"
              ? "check"
              : categoryIcon(due.bill.name, "calendar")
          }
          size={19}
        />
      </span>
      <div className="k-item__main">
        <Link className="k-item__title" href={`/subscriptions/${due.bill.id}`}>
          {due.bill.name}
        </Link>
        <div className="k-item__sub">
          <span>
            {due.state === "paid"
              ? `Paid ${friendlyDay(due.date, today)}`
              : due.state === "late"
                ? `Expected ${relativeDays(due.date, today)}, no payment yet`
                : `${friendlyDay(due.date, today)}, ${relativeDays(due.date, today)}`}
          </span>
        </div>
      </div>
      {record && (due.state === "late" || due.state === "due") ? (
        <div className="k-item__tag k-above">
          <AddButton
            label="Add payment"
            small
            request={{
              billId: due.bill.id,
              description: due.bill.name,
              amount: estimate ? "" : tidyAmount(due.amount),
              date: due.date < today ? due.date : today,
            }}
          />
        </div>
      ) : null}
      <div
        className={
          due.state === "paid"
            ? "k-item__end k-num k-muted"
            : "k-item__end k-num"
        }
      >
        <span>
          {estimate ? (
            <span title="Average of the expected range">~</span>
          ) : null}
          <MoneyDisplay
            amount={due.amount}
            currency={due.currencyCode}
            decimalPlaces={due.bill.decimalPlaces}
          />
        </span>
      </div>
    </li>
  );
}
