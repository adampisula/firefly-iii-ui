import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead } from "@/components/kit/page";
import { SheetButton } from "@/components/kit/sheet-button";
import { Icon } from "@/components/ui/icon";
import { MoneyDisplay } from "@/components/kit/money";
import { recurrenceChoices } from "@/features/recurrences/choices";
import { RecurrenceForm } from "@/features/recurrences/recurrence-form";
import {
  listRecurrences,
  recurrenceParties,
  repeatLabel,
} from "@/features/recurrences/service";
import { openPage } from "@/lib/page-context";
import { addDays, friendlyDay } from "@/lib/period";

export const metadata: Metadata = { title: "Recurring transactions" };

const ICONS: Readonly<Record<string, string>> = {
  withdrawal: "arrowUR",
  deposit: "arrowDL",
  transfer: "swap",
};

export default async function RecurrencesPage() {
  const { client, today } = await openPage();
  const [recurrences, choices] = await Promise.all([
    listRecurrences(client),
    recurrenceChoices(client),
  ]);
  const rows = recurrences
    .map((item) => ({
      ...item,
      next: item.active
        ? item.upcoming.find((date) => date >= today)
        : undefined,
    }))
    .sort((left, right) =>
      (left.next ?? "9999").localeCompare(right.next ?? "9999"),
    );
  const add = (
    <SheetButton label="Add recurring" title="Add recurring transaction">
      <RecurrenceForm choices={choices} tomorrow={addDays(today, 1)} />
    </SheetButton>
  );
  return (
    <div className="k-page">
      <PageHead
        title="Recurring transactions"
        lede="Firefly adds these by itself on the day, through its daily job."
      >
        {add}
      </PageHead>
      <section className="k-card k-card--flush">
        {rows.length === 0 ? (
          <Empty icon="repeat" title="Nothing repeats yet" action={add}>
            Useful for fixed transfers, such as moving money to savings every
            month.
          </Empty>
        ) : (
          <ul className="k-list">
            {rows.map((item) => (
              <li className="k-item" key={item.id}>
                <span className="k-ico" aria-hidden="true">
                  <Icon name={ICONS[item.type] ?? "repeat"} size={19} />
                </span>
                <div className="k-item__main">
                  <Link
                    className="k-item__title"
                    href={`/recurrences/${item.id}`}
                  >
                    {item.title}
                  </Link>
                  <div className="k-item__sub">
                    <span>
                      {[
                        repeatLabel(item),
                        item.active
                          ? item.next
                            ? `next ${friendlyDay(item.next, today)}`
                            : "finished"
                          : "turned off",
                        recurrenceParties(item),
                      ].join(" · ")}
                    </span>
                  </div>
                </div>
                <div className="k-item__end k-num">
                  {item.transactions.map((line) => (
                    <MoneyDisplay
                      key={line.id}
                      amount={line.amount}
                      currency={line.currencyCode}
                      decimalPlaces={line.decimalPlaces}
                    />
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
