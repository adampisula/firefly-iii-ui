import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddButton } from "@/components/kit/add-button";
import { FlowChart, TrendChart } from "@/components/kit/charts";
import { CardHead, PageHead } from "@/components/kit/page";
import { pageNumber } from "@/components/kit/pages";
import { SheetButton } from "@/components/kit/sheet-button";
import { MoneyDisplay } from "@/components/kit/money";
import { AccountForm, DeleteAccount } from "@/features/accounts/account-form";
import {
  accountTypeLabel,
  getAccount,
  LIABILITY_DIRECTIONS,
} from "@/features/accounts/service";
import { FeedCard } from "@/features/transactions/feed-card";
import { loadAccountFeed } from "@/features/transactions/query";
import { absolute, addAmounts, negate } from "@/lib/finance/decimal";
import { openPage, settle, type SearchParams } from "@/lib/page-context";
import { addDays, longDay, monthsEnding, resolvePeriod } from "@/lib/period";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const { client, today } = await openPage();
  const query = await searchParams;
  const period = resolvePeriod(query.period, today);
  const account = await getAccount(client, id);
  if (!account) notFound();

  const months = monthsEnding(resolvePeriod(undefined, today), 12, today);
  const dates = [
    addDays(months[0].start, -1),
    ...months.map((month) => (month.current ? today : month.end)),
  ];
  const [feed, history] = await Promise.all([
    loadAccountFeed(client, id, period, pageNumber(query.page)),
    // Balances per month end. A gap would draw a wrong line: all or nothing.
    settle(
      Promise.all(
        dates.map(async (date) => ({
          date,
          value: (await getAccount(client, id, date))?.currentBalance || "0",
        })),
      ),
      [],
    ),
  ]);

  const own = account.type === "asset" || account.type === "liability";
  const money = (amount: string) => (
    <MoneyDisplay
      amount={amount}
      currency={account.currencyCode}
      decimalPlaces={account.decimalPlaces}
    />
  );
  const used = history.findIndex((point) => /[1-9]/.test(point.value));
  const trend = used < 0 ? [] : history.slice(Math.max(0, used - 1));
  // What was paid to (or by) someone each month: the growth of their balance.
  const flows = months.map((month, index) => ({
    key: month.key,
    label: month.label,
    expense:
      history.length > 0
        ? absolute(
            addAmounts(
              [history[index + 1].value, negate(history[index].value)],
              account.decimalPlaces,
            ),
          )
        : "0",
  }));
  const yearTotal = addAmounts(
    flows.map((flow) => flow.expense),
    account.decimalPlaces,
  );
  const facts: [string, React.ReactNode][] = [
    ...(account.iban ? [["IBAN", account.iban] as [string, string]] : []),
    ...(account.accountNumber
      ? [["Account number", account.accountNumber] as [string, string]]
      : []),
    ...(account.type === "liability"
      ? ([
          [
            "Who owes whom",
            LIABILITY_DIRECTIONS.find(
              (item) => item.value === account.liabilityDirection,
            )?.label ?? "Unknown",
          ],
          [
            "Interest",
            `${account.interest ?? "0"}% ${account.interestPeriod ?? ""}`,
          ],
        ] as [string, string][])
      : []),
    ...(account.openingBalance &&
    /[1-9]/.test(account.openingBalance) &&
    account.openingBalanceDate
      ? [
          [
            "Started with",
            <span key="opening">
              {money(account.openingBalance)} on{" "}
              {longDay(account.openingBalanceDate)}
            </span>,
          ] as [string, React.ReactNode],
        ]
      : []),
    ...(own && !account.includeNetWorth
      ? [["Net worth", "Not counted"] as [string, string]]
      : []),
    ...(account.notes ? [["Notes", account.notes] as [string, string]] : []),
  ];

  return (
    <div className="k-page">
      <PageHead
        title={account.name}
        lede={`${accountTypeLabel(account)}${account.active ? "" : ", closed"}`}
        back={{
          href: own ? "/accounts" : `/accounts?show=${account.type}`,
          label: own
            ? "Accounts"
            : account.type === "expense"
              ? "Payees"
              : "Payers",
        }}
      >
        {account.active && account.type === "asset" ? (
          <>
            <AddButton request={{ accountId: id }} primary />
            <Link className="k-btn" href={`/accounts/${id}/reconcile`}>
              Check statement
            </Link>
          </>
        ) : null}
        <SheetButton label="Edit" title="Edit account" icon="edit">
          <AccountForm account={account} currencies={[]} today={today} />
        </SheetButton>
        <DeleteAccount id={id} name={account.name} />
      </PageHead>

      <div className={facts.length > 0 ? "k-grid k-grid--main" : "k-grid"}>
        <section className="k-card">
          {own ? (
            <>
              <div className="k-figure">
                <span>
                  {account.type === "liability" ? "Outstanding" : "Balance"}
                </span>
                <strong className="k-hero k-num">
                  {money(account.currentBalance || "0")}
                </strong>
              </div>
              <TrendChart
                points={trend}
                currency={account.currencyCode}
                decimalPlaces={account.decimalPlaces}
                label="Balance over the last year"
                height={220}
              />
            </>
          ) : (
            <>
              <div className="k-figure">
                <span>
                  {account.type === "expense" ? "Paid" : "Received"} in the last
                  12 months
                </span>
                <strong className="k-hero k-num">{money(yearTotal)}</strong>
              </div>
              <FlowChart
                months={flows}
                currency={account.currencyCode}
                decimalPlaces={account.decimalPlaces}
                single={account.type === "expense" ? "Paid" : "Received"}
                height={190}
              />
            </>
          )}
        </section>
        {facts.length > 0 ? (
          <section className="k-card">
            <CardHead title="Details" />
            <dl className="k-facts">
              {facts.map(([label, content]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{content}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}
      </div>

      <FeedCard
        feed={feed}
        period={period}
        today={today}
        path={`/accounts/${id}`}
        params={query}
        add={
          account.type === "asset" && account.active
            ? { accountId: id }
            : undefined
        }
      />
    </div>
  );
}
