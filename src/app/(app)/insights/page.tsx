import type { Metadata } from "next";
import Link from "next/link";
import { FlowChart } from "@/components/kit/charts";
import {
  CardHead,
  categoryIcon,
  Empty,
  Meter,
  PageHead,
} from "@/components/kit/page";
import { PeriodNav } from "@/components/kit/period-nav";
import { Icon } from "@/components/ui/icon";
import { MoneyDisplay } from "@/components/kit/money";
import {
  breakdownRows,
  changePercent,
  GROUPINGS,
  loadBreakdown,
  total,
  type Side,
} from "@/features/analysis/breakdown";
import { getPrimaryCurrency, loadMonths } from "@/features/analysis/months";
import { absolute, addAmounts } from "@/lib/finance/decimal";
import { one, openPage, type SearchParams } from "@/lib/page-context";
import { monthsEnding, resolvePeriod, shiftPeriod } from "@/lib/period";

export const metadata: Metadata = { title: "Insights" };

export default async function InsightsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { client, today } = await openPage();
  const params = await searchParams;
  const period = resolvePeriod(params.period, today);
  const side: Side = one(params.side) === "income" ? "income" : "expense";
  const groupings = GROUPINGS.filter((item) => item.operation[side]);
  const grouping =
    groupings.find((item) => item.key === one(params.by)) ?? groupings[0];
  const before = shiftPeriod(period, -1, today);
  const [primary, now, earlier, months] = await Promise.all([
    getPrimaryCurrency(client),
    loadBreakdown(client, grouping, side, period),
    before ? loadBreakdown(client, grouping, side, before) : [],
    loadMonths(client, monthsEnding(period, 12, today), today),
  ]);
  // The primary currency unless only another one was used.
  const used = [...new Set(now.map((point) => point.currencyCode))].sort(
    (left, right) =>
      Number(right === primary.code) - Number(left === primary.code) ||
      left.localeCompare(right),
  );
  const asked = one(params.currency);
  const currency =
    used.find((code) => code === asked) ?? used[0] ?? primary.code;
  const places =
    now.find((point) => point.currencyCode === currency)?.decimalPlaces ??
    primary.decimalPlaces;
  const rows = breakdownRows(now, earlier, currency);
  const sum = total(rows, places);
  const sumBefore = before
    ? total(breakdownRows(earlier, [], currency), places)
    : null;
  const change = changePercent(sum, sumBefore);
  const top = Number(rows[0]?.amount ?? 0);
  const money = (amount: string) => (
    <MoneyDisplay amount={amount} currency={currency} decimalPlaces={places} />
  );
  const href = (changes: Record<string, string>) => {
    const next = new URLSearchParams();
    for (const key of ["period", "side", "by", "currency"]) {
      const value = changes[key] ?? one(params[key]);
      if (value) next.set(key, value);
    }
    return `/insights?${next}`;
  };
  const keep = one(params.period) ? `?period=${period.key}` : "";
  const flow = months.map(({ period: month, byCurrency }) => ({
    key: month.key,
    label: month.label,
    income: byCurrency[currency]?.earned ?? "0",
    expense: absolute(byCurrency[currency]?.spent ?? "0"),
  }));
  const complete = flow.filter(
    (month, index) =>
      !months[index].period.current &&
      (/[1-9]/.test(month.income) || /[1-9]/.test(month.expense)),
  );
  const average = (key: "income" | "expense") =>
    (
      Number(
        addAmounts(
          complete.map((month) => month[key]),
          places,
        ),
      ) / Math.max(1, complete.length)
    ).toFixed(places);

  return (
    <div className="k-page">
      <PageHead title="Insights">
        <PeriodNav period={period.key} today={today} />
      </PageHead>

      <div className="k-toolbar">
        <nav className="k-seg" aria-label="Spending or income">
          {(
            [
              ["expense", "Spending"],
              ["income", "Income"],
            ] as const
          ).map(([key, label]) => (
            <Link
              key={key}
              href={href({ side: key })}
              aria-current={key === side ? "true" : undefined}
              scroll={false}
            >
              {label}
            </Link>
          ))}
        </nav>
        <nav className="k-seg" aria-label="Group by">
          {groupings.map((item) => (
            <Link
              key={item.key}
              href={href({ by: item.key })}
              aria-current={item.key === grouping.key ? "true" : undefined}
              scroll={false}
            >
              {item.key === "party" && side === "income" ? "Payer" : item.label}
            </Link>
          ))}
        </nav>
        {used.length > 1 ? (
          <nav className="k-seg" aria-label="Currency">
            {used.map((code) => (
              <Link
                key={code}
                href={href({ currency: code })}
                aria-current={code === currency ? "true" : undefined}
                scroll={false}
              >
                {code}
              </Link>
            ))}
          </nav>
        ) : null}
      </div>

      <div className="k-grid k-grid--main">
        <section className="k-card">
          <div className="k-figure k-insight-total">
            <span>
              {side === "expense" ? "Spent" : "Received"} in{" "}
              {period.kind === "rolling"
                ? "the last 30 days"
                : period.kind === "all"
                  ? "all time"
                  : period.label}
            </span>
            <strong className="k-hero k-num">{money(sum)}</strong>
            {change !== null && before ? (
              <small>
                {change === 0
                  ? "The same as"
                  : `${Math.abs(change)}% ${change > 0 ? "more" : "less"} than`}{" "}
                {before.label}
                {period.current ? " as a whole" : ""}
              </small>
            ) : null}
          </div>
          {rows.length === 0 ? (
            <Empty icon="chart" title="Nothing to show">
              {side === "expense"
                ? "No spending in this period."
                : "No income in this period."}
            </Empty>
          ) : (
            <ul className="k-list k-bars">
              {rows.map((row) => {
                const share =
                  Number(sum) > 0 ? Number(row.amount) / Number(sum) : 0;
                const moved = changePercent(row.amount, row.before);
                return (
                  <li key={row.id ?? row.name}>
                    <Icon
                      name={
                        row.id === null
                          ? "help"
                          : categoryIcon(
                              row.name,
                              grouping.key === "party" ? "bag" : "tag",
                            )
                      }
                      size={17}
                    />
                    <div className="k-meter-row">
                      <span className="k-meter-row__top">
                        {row.id !== null ? (
                          <Link
                            href={`${grouping.href(row.id, row.name)}${keep}`}
                          >
                            {row.name}
                          </Link>
                        ) : grouping.key === "category" ||
                          grouping.key === "budget" ? (
                          <Link
                            href={`/transactions?${grouping.key}=none${keep.replace("?", "&")}`}
                          >
                            {row.name}
                          </Link>
                        ) : (
                          <span>{row.name}</span>
                        )}
                        <span className="k-num">{money(row.amount)}</span>
                      </span>
                      <Meter
                        ratio={top > 0 ? Number(row.amount) / top : 0}
                        label={`${row.name} compared with the largest`}
                      />
                      <span className="k-insight-note">
                        <span>
                          {share < 0.01 ? "Under 1" : Math.round(share * 100)}%
                          of the total
                        </span>
                        {before ? (
                          <span>
                            {row.before === null
                              ? `New since ${before.label}`
                              : moved === 0
                                ? "Unchanged"
                                : moved === null
                                  ? null
                                  : `${moved > 0 ? "+" : "−"}${Math.abs(moved)}% vs ${before.label}`}
                          </span>
                        ) : null}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="k-card">
          <CardHead title="In and out per month" />
          <dl className="k-sum">
            <div>
              <dt>Average in</dt>
              <dd className="k-num k-pos">{money(average("income"))}</dd>
            </div>
            <div>
              <dt>Average out</dt>
              <dd className="k-num">{money(average("expense"))}</dd>
            </div>
          </dl>
          <FlowChart
            months={flow}
            currency={currency}
            decimalPlaces={places}
            selected={period.kind === "month" ? period.key : undefined}
            height={220}
          />
        </section>
      </div>
    </div>
  );
}
