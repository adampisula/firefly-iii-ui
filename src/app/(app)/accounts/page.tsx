import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead } from "@/components/kit/page";
import { pageNumber, Pages } from "@/components/kit/pages";
import { SheetButton } from "@/components/kit/sheet-button";
import { Icon } from "@/components/ui/icon";
import { MoneyDisplay } from "@/components/kit/money";
import { AccountForm } from "@/features/accounts/account-form";
import {
  accountTypeLabel,
  listAccounts,
  type AccountRecord,
} from "@/features/accounts/service";
import { currencyChoices } from "@/features/currencies/choices";
import { searchAccounts } from "@/features/search/service";
import { addAmounts } from "@/lib/finance/decimal";
import { one, openPage, type SearchParams } from "@/lib/page-context";
import { daysBetween, longDay, relativeDays } from "@/lib/period";

export const metadata: Metadata = { title: "Accounts" };

const VIEWS = [
  { key: "", label: "Yours" },
  { key: "expense", label: "Payees" },
  { key: "revenue", label: "Payers" },
  { key: "closed", label: "Closed" },
] as const;

const GROUPS: readonly {
  title: string;
  icon: string;
  has: (account: AccountRecord) => boolean;
}[] = [
  {
    title: "Everyday",
    icon: "wallet",
    has: ({ type, role }) =>
      type === "asset" && role !== "savingAsset" && role !== "ccAsset",
  },
  {
    title: "Savings",
    icon: "jar",
    has: ({ type, role }) => type === "asset" && role === "savingAsset",
  },
  {
    title: "Credit cards",
    icon: "card",
    has: ({ type, role }) => type === "asset" && role === "ccAsset",
  },
  {
    title: "Loans and debts",
    icon: "building",
    has: ({ type }) => type === "liability",
  },
];

/** One total per currency: amounts in different currencies never mix. */
function totals(accounts: readonly AccountRecord[]) {
  const byCurrency = new Map<string, AccountRecord[]>();
  for (const account of accounts)
    byCurrency.set(account.currencyCode, [
      ...(byCurrency.get(account.currencyCode) ?? []),
      account,
    ]);
  return [...byCurrency].map(([currency, list]) => ({
    currency,
    decimalPlaces: list[0].decimalPlaces,
    amount: addAmounts(
      list.map((account) => account.currentBalance || "0"),
      list[0].decimalPlaces,
    ),
  }));
}

function lastUsed(date: string, today: string): string {
  const day = date.slice(0, 10);
  return daysBetween(day, today) < 32 ? relativeDays(day, today) : longDay(day);
}

function AccountRows({
  accounts,
  icon,
  today,
  balance = true,
}: {
  accounts: readonly AccountRecord[];
  icon: string;
  today: string;
  balance?: boolean;
}) {
  return (
    <ul className="k-list">
      {accounts.map((account) => (
        <li className="k-item" key={account.id}>
          <span className="k-ico" aria-hidden="true">
            <Icon name={icon} size={19} />
          </span>
          <div className="k-item__main">
            <Link className="k-item__title" href={`/accounts/${account.id}`}>
              {account.name}
            </Link>
            <div className="k-item__sub">
              <span>
                {[
                  balance ? accountTypeLabel(account) : "",
                  account.lastActivity
                    ? `Last used ${lastUsed(account.lastActivity, today)}`
                    : "Not used yet",
                  account.includeNetWorth || !balance ? "" : "Not in net worth",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>
          </div>
          <div className="k-item__end k-num">
            {balance ? (
              <MoneyDisplay
                amount={account.currentBalance || "0"}
                currency={account.currencyCode}
                decimalPlaces={account.decimalPlaces}
              />
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function AccountsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { client, today } = await openPage();
  const params = await searchParams;
  const view = VIEWS.find((item) => item.key === one(params.show))?.key ?? "";
  const others = view === "expense" || view === "revenue";
  const query = (one(params.q) ?? "").trim().slice(0, 100);
  const page = pageNumber(params.page);

  const own = async () => {
    const lists = await Promise.all(
      ["asset", "liability"].map((type) =>
        listAccounts(client, { type, limit: 500 }),
      ),
    );
    return lists
      .flatMap((list) => list.accounts)
      .filter((account) => account.active === (view !== "closed"));
  };
  const payees = async () => {
    if (!query) return listAccounts(client, { type: view, page, limit: 50 });
    const found = await searchAccounts(client, query, "all", view);
    return {
      accounts: found.map(
        (item) =>
          ({
            ...item,
            type: view,
            includeNetWorth: true,
            lastActivity: null,
            liabilityType: null,
          }) as unknown as AccountRecord,
      ),
      page: 1,
      pageCount: 1,
      total: found.length,
    };
  };
  const [accounts, list, currencies] = await Promise.all([
    others ? [] : own(),
    others ? payees() : null,
    currencyChoices(client),
  ]);

  return (
    <div className="k-page">
      <PageHead title="Accounts">
        <SheetButton label="Add account">
          <AccountForm currencies={currencies} today={today} />
        </SheetButton>
      </PageHead>

      <nav
        className="k-seg"
        aria-label="Which accounts"
        style={{ justifySelf: "start" }}
      >
        {VIEWS.map((item) => (
          <Link
            key={item.key}
            href={item.key ? `/accounts?show=${item.key}` : "/accounts"}
            aria-current={item.key === view ? "true" : undefined}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {list ? (
        <>
          <form className="k-toolbar" role="search">
            <input type="hidden" name="show" value={view} />
            <input
              className="k-input"
              type="search"
              name="q"
              defaultValue={query}
              aria-label={view === "expense" ? "Find a payee" : "Find a payer"}
              placeholder={view === "expense" ? "Find a payee" : "Find a payer"}
            />
            <button className="k-btn" type="submit">
              Find
            </button>
          </form>
          <section className="k-card k-card--flush">
            {list.accounts.length > 0 ? (
              <AccountRows
                accounts={list.accounts}
                icon={view === "expense" ? "bag" : "case"}
                today={today}
                balance={false}
              />
            ) : (
              <Empty
                icon="users"
                title={query ? "No matches" : "Nobody here yet"}
              >
                {query
                  ? `Nothing is called “${query}”.`
                  : "Names appear here by themselves when you add transactions."}
              </Empty>
            )}
          </section>
          <Pages
            path="/accounts"
            params={params}
            page={list.page}
            pages={list.pageCount}
            words={["Previous", "Next"]}
          />
        </>
      ) : accounts.length === 0 ? (
        <section className="k-card">
          {view === "closed" ? (
            <Empty icon="check" title="No closed accounts">
              Accounts you no longer use move here, with their history.
            </Empty>
          ) : (
            <Empty icon="wallet" title="No accounts yet">
              Add your bank account first. Everything else builds on it.
            </Empty>
          )}
        </section>
      ) : view === "closed" ? (
        <section className="k-card k-card--flush">
          <AccountRows accounts={accounts} icon="lock" today={today} />
        </section>
      ) : (
        GROUPS.map((group) => {
          const members = accounts.filter(group.has);
          if (members.length === 0) return null;
          return (
            <section className="k-card k-card--flush" key={group.title}>
              <div className="k-card__head">
                <h2>{group.title}</h2>
                <span className="k-num k-muted">
                  {totals(members).map((total, index) => (
                    <span key={total.currency}>
                      {index > 0 ? " + " : ""}
                      <MoneyDisplay
                        amount={total.amount}
                        currency={total.currency}
                        decimalPlaces={total.decimalPlaces}
                      />
                    </span>
                  ))}
                </span>
              </div>
              <AccountRows accounts={members} icon={group.icon} today={today} />
            </section>
          );
        })
      )}
    </div>
  );
}
