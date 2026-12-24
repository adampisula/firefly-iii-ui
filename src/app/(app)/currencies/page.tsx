import type { Metadata } from "next";
import { PageHead } from "@/components/kit/page";
import { SheetButton } from "@/components/kit/sheet-button";
import { Icon } from "@/components/ui/icon";
import {
  listCurrencies,
  type CurrencyRecord,
} from "@/features/currencies/service";
import {
  CurrencyForm,
  CurrencySwitch,
  DeleteCurrency,
} from "@/features/settings/forms";
import { openPage } from "@/lib/page-context";

export const metadata: Metadata = { title: "Currencies" };

function CurrencyRow({ currency }: { currency: CurrencyRecord }) {
  return (
    <li className="k-item">
      <span className="k-ico" aria-hidden="true">
        {currency.symbol.slice(0, 3)}
      </span>
      <div className="k-item__main">
        <span className="k-item__title">{currency.name}</span>
        <div className="k-item__sub">
          <span>{currency.code}</span>
        </div>
      </div>
      <div className="k-item__end k-actions">
        {currency.primary ? (
          <span className="k-badge" data-tone="good">
            Main currency
          </span>
        ) : currency.enabled ? (
          <>
            <CurrencySwitch
              code={currency.code}
              change="primary"
              label="Make main"
            />
            <CurrencySwitch
              code={currency.code}
              change="disable"
              label="Turn off"
            />
          </>
        ) : (
          <>
            <CurrencySwitch
              code={currency.code}
              change="enable"
              label="Turn on"
            />
            <DeleteCurrency code={currency.code} />
          </>
        )}
        {currency.enabled ? (
          <SheetButton
            label="Edit"
            title={`Edit ${currency.name}`}
            icon="edit"
            className="k-btn k-btn--ghost k-btn--sm"
          >
            <CurrencyForm currency={currency} />
          </SheetButton>
        ) : null}
      </div>
    </li>
  );
}

export default async function CurrenciesPage() {
  const { client } = await openPage();
  const all = (await listCurrencies(client)).sort(
    (left, right) =>
      Number(right.primary) - Number(left.primary) ||
      left.name.localeCompare(right.name),
  );
  const enabled = all.filter((currency) => currency.enabled);
  const others = all.filter((currency) => !currency.enabled);
  return (
    <div className="k-page k-narrow">
      <PageHead
        title="Currencies"
        lede="Totals such as net worth are shown in your main currency."
        back={{ href: "/settings", label: "Settings" }}
      >
        <SheetButton label="Add currency">
          <CurrencyForm />
        </SheetButton>
      </PageHead>
      <section className="k-card k-card--flush">
        <ul className="k-list">
          {enabled.map((currency) => (
            <CurrencyRow key={currency.code} currency={currency} />
          ))}
        </ul>
      </section>
      {others.length > 0 ? (
        <details className="k-details">
          <summary>
            {others.length} more you can turn on
            <Icon name="down" size={16} />
          </summary>
          <section className="k-card k-card--flush">
            <ul className="k-list">
              {others.map((currency) => (
                <CurrencyRow key={currency.code} currency={currency} />
              ))}
            </ul>
          </section>
        </details>
      ) : null}
    </div>
  );
}
