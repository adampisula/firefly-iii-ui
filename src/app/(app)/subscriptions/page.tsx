import type { Metadata } from "next";
import Link from "next/link";
import { categoryIcon, Empty, PageHead } from "@/components/kit/page";
import { PeriodNav } from "@/components/kit/period-nav";
import { SheetButton } from "@/components/kit/sheet-button";
import { Icon } from "@/components/ui/icon";
import { MoneyDisplay } from "@/components/kit/money";
import { listObjectGroups } from "@/features/classification/service";
import { currencyChoices } from "@/features/currencies/choices";
import { BillForm } from "@/features/subscriptions/bill-form";
import { BillRow } from "@/features/subscriptions/bill-row";
import { billsInPeriod, type BillDue } from "@/features/subscriptions/month";
import {
  frequencyLabel,
  listBills,
  yearlyCost,
} from "@/features/subscriptions/service";
import { addAmounts } from "@/lib/finance/decimal";
import { openPage, settle, type SearchParams } from "@/lib/page-context";
import { asMonth, resolvePeriod } from "@/lib/period";

export const metadata: Metadata = { title: "Subscriptions" };

function Sum({ items }: { items: readonly BillDue[] }) {
  const currencies = [...new Set(items.map((item) => item.currencyCode))];
  if (currencies.length === 0) return <>None</>;
  return currencies.map((currency, index) => {
    const own = items.filter((item) => item.currencyCode === currency);
    const places = own[0].bill.decimalPlaces;
    return (
      <span key={currency}>
        {index > 0 ? " + " : ""}
        <MoneyDisplay
          amount={addAmounts(
            own.map((item) => item.amount),
            places,
          )}
          currency={currency}
          decimalPlaces={places}
        />
      </span>
    );
  });
}

export default async function SubscriptionsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { client, today } = await openPage();
  const period = asMonth(
    resolvePeriod((await searchParams).period, today),
    today,
  );
  const [bills, currencies, groups] = await Promise.all([
    listBills(client, false, period),
    currencyChoices(client),
    settle(listObjectGroups(client), []),
  ]);
  const due = billsInPeriod(bills, period, today);
  const open = due.filter((item) => item.state !== "paid");
  const paid = due.filter((item) => item.state === "paid");
  const add = (
    <SheetButton label="Add subscription">
      <BillForm
        currencies={currencies}
        groups={groups.map((group) => group.title)}
        today={today}
      />
    </SheetButton>
  );
  const sections = [
    ...new Set(
      bills
        .filter((bill) => bill.active)
        .map((bill) => bill.objectGroupTitle ?? ""),
    ),
  ].sort((left, right) =>
    left ? (right ? left.localeCompare(right) : -1) : 1,
  );
  const stopped = bills.filter((bill) => !bill.active);

  const row = (bill: (typeof bills)[number]) => (
    <li className="k-item" key={bill.id}>
      <span className="k-ico" aria-hidden="true">
        <Icon name={categoryIcon(bill.name, "calendar")} size={19} />
      </span>
      <div className="k-item__main">
        <Link className="k-item__title" href={`/subscriptions/${bill.id}`}>
          {bill.name}
        </Link>
        <div className="k-item__sub">
          <span>{frequencyLabel(bill)}</span>
        </div>
      </div>
      <div className="k-item__end k-num">
        <MoneyDisplay
          amount={bill.amountAvg}
          currency={bill.currencyCode}
          decimalPlaces={bill.decimalPlaces}
        />
        {bill.repeatFreq === "yearly" && bill.skip === 0 ? null : (
          <small>
            <MoneyDisplay
              amount={yearlyCost(bill).toFixed(bill.decimalPlaces)}
              currency={bill.currencyCode}
              decimalPlaces={bill.decimalPlaces}
            />{" "}
            a year
          </small>
        )}
      </div>
    </li>
  );

  return (
    <div className="k-page">
      <PageHead title="Subscriptions">
        <PeriodNav period={period.key} today={today} monthsOnly />
        {add}
      </PageHead>

      {bills.length === 0 ? (
        <section className="k-card">
          <Empty icon="calendar" title="No subscriptions yet" action={add}>
            Add rent, insurance, streaming and other regular bills to see what
            is still to come each month.
          </Empty>
        </section>
      ) : (
        <>
          <section className="k-card k-figures">
            <div className="k-figure">
              <span>Still to pay in {period.label}</span>
              <strong className="k-hero k-num">
                <Sum items={open} />
              </strong>
            </div>
            <div className="k-figure k-figure--low">
              <span>Paid</span>
              <strong className="k-num">
                <Sum items={paid} />
              </strong>
            </div>
          </section>

          <div className="k-grid k-grid--2">
            <section className="k-card k-card--flush">
              <div className="k-card__head">
                <h2>{period.label}</h2>
              </div>
              {due.length === 0 ? (
                <p className="k-hint k-pad">Nothing is due this month.</p>
              ) : (
                <ul className="k-list">
                  {[...open, ...paid].map((item) => (
                    <BillRow key={item.key} due={item} today={today} record />
                  ))}
                </ul>
              )}
            </section>
            <section className="k-card k-card--flush">
              <div className="k-card__head">
                <h2>All subscriptions</h2>
              </div>
              {sections.map((title) => (
                <section key={title || "none"}>
                  {sections.length > 1 ? (
                    <div className="k-day">
                      <h3>{title || "Other"}</h3>
                    </div>
                  ) : null}
                  <ul className="k-list">
                    {bills
                      .filter(
                        (bill) =>
                          bill.active &&
                          (bill.objectGroupTitle ?? "") === title,
                      )
                      .map(row)}
                  </ul>
                </section>
              ))}
            </section>
          </div>
          {stopped.length > 0 ? (
            <details className="k-details">
              <summary>
                {stopped.length} cancelled <Icon name="down" size={15} />
              </summary>
              <section className="k-card k-card--flush">
                <ul className="k-list">{stopped.map(row)}</ul>
              </section>
            </details>
          ) : null}
        </>
      )}
    </div>
  );
}
