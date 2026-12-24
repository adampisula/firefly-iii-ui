import type { Metadata } from "next";
import { Empty, PageHead } from "@/components/kit/page";
import { SheetButton } from "@/components/kit/sheet-button";
import { currencyChoices } from "@/features/currencies/choices";
import { listRates } from "@/features/currencies/service";
import { DeleteRate, RateForm } from "@/features/settings/forms";
import { friendlyDay } from "@/lib/period";
import { tidyAmount } from "@/lib/finance/decimal";
import { openPage } from "@/lib/page-context";

export const metadata: Metadata = { title: "Exchange rates" };

export default async function ExchangeRatesPage() {
  const { client, today } = await openPage();
  const [rates, currencies] = await Promise.all([
    listRates(client),
    currencyChoices(client),
  ]);
  const sorted = rates.sort(
    (left, right) =>
      (right.date ?? "").localeCompare(left.date ?? "") ||
      left.from.localeCompare(right.from),
  );
  const add =
    currencies.length > 1 ? (
      <SheetButton label="Add rate" title="Add exchange rate">
        <RateForm currencies={currencies} today={today} />
      </SheetButton>
    ) : null;
  return (
    <div className="k-page k-narrow">
      <PageHead
        title="Exchange rates"
        lede="Used to show amounts in your main currency. The newest rate on or before a transaction applies."
        back={{ href: "/settings", label: "Settings" }}
      >
        {add}
      </PageHead>
      <section className="k-card k-card--flush">
        {sorted.length === 0 ? (
          <Empty icon="percent" title="No rates yet" action={add}>
            {currencies.length > 1
              ? "Add one for each currency you use besides your main one."
              : "You use one currency, so nothing needs converting."}
          </Empty>
        ) : (
          <ul className="k-list">
            {sorted.map((rate) => (
              <li className="k-item" key={rate.id}>
                <div className="k-item__main">
                  <span className="k-item__title k-num">
                    1 {rate.from} = {tidyAmount(rate.rate)} {rate.to}
                  </span>
                  <div className="k-item__sub">
                    <span>
                      {rate.date
                        ? `from ${friendlyDay(rate.date.slice(0, 10), today)}`
                        : ""}
                    </span>
                  </div>
                </div>
                <div className="k-item__end">
                  <DeleteRate rate={rate} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
