import Link from "next/link";
import type { ReactNode } from "react";
import { AddButton } from "@/components/kit/add-button";
import { FlowChart, TrendChart } from "@/components/kit/charts";
import {
  CardHead,
  categoryIcon,
  Empty,
  Meter,
  Notice,
  PageHead,
} from "@/components/kit/page";
import { PeriodNav } from "@/components/kit/period-nav";
import { Icon } from "@/components/ui/icon";
import { MoneyDisplay } from "@/components/kit/money";
import { BudgetMeter } from "@/features/budgets/budget-line";
import { budgetTone, monthPace } from "@/features/budgets/month";
import { BillRow } from "@/features/subscriptions/bill-row";
import { FeedList } from "@/features/transactions/feed-list";
import { absolute, addAmounts, negate } from "@/lib/finance/decimal";
import type { Period } from "@/lib/period";
import type { OverviewData } from "./service";

export function OverviewDashboard({
  data,
  period,
  today,
}: {
  data: OverviewData;
  period: Period;
  today: string;
}) {
  const { code, decimalPlaces } = data.primary;
  const money = (amount: string, currency = code, places = decimalPlaces) => (
    <MoneyDisplay amount={amount} currency={currency} decimalPlaces={places} />
  );
  const keep = period.current ? "" : `?period=${period.key}`;
  const month = data.months[data.months.length - 1];
  const totals = month.byCurrency[code] ?? {};
  const others = Object.entries(month.byCurrency).filter(
    ([currency]) => currency !== code,
  );
  const worth = data.months.flatMap(({ period: item, byCurrency }) =>
    byCurrency[code]?.["net-worth"]
      ? [
          {
            date: item.current ? today : item.end,
            value: byCurrency[code]["net-worth"],
          },
        ]
      : [],
  );
  // Months before the first transaction would draw a flat line at zero.
  const firstUsed = worth.findIndex((point) => /[1-9]/.test(point.value));
  const trend = firstUsed < 0 ? [] : worth.slice(firstUsed);
  const now = trend[trend.length - 1]?.value ?? totals["net-worth"] ?? "0";
  const before = trend[trend.length - 2]?.value;
  const change = before
    ? addAmounts([now, negate(before)], decimalPlaces)
    : null;

  const income = totals.earned ?? "0";
  const spent = absolute(totals.spent ?? "0");
  const net = addAmounts([income, negate(spent)], decimalPlaces);

  const pace = monthPace(period, today);
  const limited = data.budgets
    .filter((line) => line.limit)
    .sort((left, right) => (right.ratio ?? 0) - (left.ratio ?? 0));
  const over = limited.filter((line) => budgetTone(line.ratio, pace) === "bad");
  const late = data.bills.filter((bill) => bill.state === "late");
  const open = data.bills.filter((bill) => bill.state !== "paid");
  const openTotal = addAmounts(
    open
      .filter((bill) => bill.currencyCode === code)
      .map((bill) => bill.amount),
    decimalPlaces,
  );

  const categories = data.categories
    .filter((item) => item.currencyCode === code)
    .map((item) => ({ ...item, amount: absolute(item.value) }))
    .sort((left, right) => Number(right.amount) - Number(left.amount));
  const top = Number(categories[0]?.amount ?? 0);

  const tasks: {
    key: string;
    tone?: "warn";
    icon: string;
    text: ReactNode;
    href: string;
    action: string;
  }[] = [
    ...(data.uncategorised > 0
      ? [
          {
            key: "uncategorised",
            icon: "tag",
            text:
              data.uncategorised === 1
                ? "1 transaction has no category"
                : `${data.uncategorised} transactions have no category`,
            href: `/transactions?category=none${period.current ? "" : `&period=${period.key}`}`,
            action: "Sort",
          },
        ]
      : []),
    ...over.map((line) => ({
      key: `budget-${line.budget.id}`,
      tone: "warn" as const,
      icon: "pie",
      text: (
        <>
          {line.budget.name} is{" "}
          {money(
            absolute(line.left ?? "0"),
            line.currencyCode,
            line.decimalPlaces,
          )}{" "}
          over budget
        </>
      ),
      href: `/budgets/${line.budget.id}${keep}`,
      action: "Look",
    })),
    ...(late.length > 0
      ? [
          {
            key: "late",
            tone: "warn" as const,
            icon: "calendar",
            text:
              late.length === 1
                ? `${late[0].bill.name} was expected but not paid`
                : `${late.length} bills were expected but not paid`,
            href: `/subscriptions${keep}`,
            action: "Check",
          },
        ]
      : []),
  ];

  return (
    <div className="k-page">
      <PageHead title="Overview">
        <PeriodNav period={period.key} today={today} monthsOnly />
      </PageHead>

      {data.missing.length > 0 ? (
        <Notice tone="warn">
          Could not load {data.missing.join(", ")}. Reload to try again.
        </Notice>
      ) : null}

      <div className="k-grid k-grid--main k-grid--even">
        <section className="k-card" aria-labelledby="worth">
          <div className="k-figure">
            <span id="worth">
              Net worth{period.current ? "" : ` at the end of ${period.label}`}
            </span>
            <strong className="k-hero k-num">{money(now)}</strong>
            <small className="k-worth">
              {change ? (
                <span className={change.startsWith("-") ? "k-neg" : "k-pos"}>
                  <MoneyDisplay
                    amount={change}
                    currency={code}
                    decimalPlaces={decimalPlaces}
                    signed
                  />{" "}
                  {period.current ? "so far this month" : "that month"}
                </span>
              ) : null}
              {others
                .filter(([, kinds]) => /[1-9]/.test(kinds["net-worth"] ?? ""))
                .map(([currency, kinds]) => (
                  <span key={currency}>
                    plus {money(kinds["net-worth"], currency, 2)}
                  </span>
                ))}
            </small>
          </div>
          <TrendChart
            points={trend}
            currency={code}
            decimalPlaces={decimalPlaces}
            label="Net worth over the last year"
            height={232}
          />
        </section>

        <section className="k-card">
          <CardHead title={period.current ? "This month" : period.label} />
          <dl className="k-sum">
            <div>
              <dt>In</dt>
              <dd className="k-num k-pos">{money(income)}</dd>
            </div>
            <div>
              <dt>Out</dt>
              <dd className="k-num">{money(negate(spent))}</dd>
            </div>
            <div>
              <dt>{net.startsWith("-") ? "Short" : "Kept"}</dt>
              <dd className="k-num">{money(net)}</dd>
            </div>
          </dl>
          <FlowChart
            months={data.months
              .slice(-6)
              .map(({ period: item, byCurrency }) => ({
                key: item.key,
                label: item.label,
                income: byCurrency[code]?.earned ?? "0",
                expense: absolute(byCurrency[code]?.spent ?? "0"),
              }))}
            currency={code}
            decimalPlaces={decimalPlaces}
            selected={period.key}
            height={150}
          />
        </section>
      </div>

      {tasks.length > 0 ? (
        <section className="k-card k-tasks" aria-label="Needs attention">
          <ul className="k-list">
            {tasks.map((task) => (
              <li key={task.key}>
                <Icon
                  name={task.icon}
                  size={18}
                  style={{ color: task.tone ? "var(--warn)" : "var(--accent)" }}
                />
                <span>{task.text}</span>
                <Link className="k-link" href={task.href}>
                  {task.action}
                  <span className="k-sr">: {task.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="k-grid k-grid--main">
        <div className="k-stack">
          <section className="k-card">
            <CardHead
              title="Budgets"
              note={
                pace !== null && limited.length > 0
                  ? "The line marks how far the month is"
                  : undefined
              }
            >
              <Link className="k-link" href={`/budgets${keep}`}>
                All budgets
              </Link>
            </CardHead>
            {limited.length > 0 ? (
              <div className="k-meters">
                {limited.slice(0, 6).map((line) => (
                  <BudgetMeter
                    key={line.budget.id}
                    line={line}
                    pace={pace}
                    href={`/budgets/${line.budget.id}${keep}`}
                  />
                ))}
              </div>
            ) : (
              <p className="k-hint">
                No limits for {period.label}.{" "}
                <Link href={`/budgets${keep}`}>Set some</Link> to see what you
                can still spend.
              </p>
            )}
          </section>
          <section className="k-card k-card--feed">
            <div className="k-card__head k-card__head--pad">
              <h2>Recent transactions</h2>
              <Link className="k-link" href={`/transactions${keep}`}>
                All transactions
              </Link>
            </div>
            {data.recent.length > 0 ? (
              <FeedList items={data.recent} today={today} />
            ) : (
              <Empty
                icon="swap"
                title="No transactions yet"
                action={<AddButton />}
              >
                Nothing was recorded in {period.label}.
              </Empty>
            )}
          </section>
        </div>

        <div className="k-stack">
          <section className="k-card k-card--flush">
            <CardHead
              title={period.current ? "Still to pay" : "Subscriptions"}
              note={
                open.length > 0 ? (
                  <>About {money(openTotal)} to go</>
                ) : undefined
              }
            >
              <Link className="k-link" href={`/subscriptions${keep}`}>
                All
              </Link>
            </CardHead>
            {open.length > 0 ? (
              <ul className="k-list">
                {open.slice(0, 5).map((due) => (
                  <BillRow key={due.key} due={due} today={today} />
                ))}
              </ul>
            ) : (
              <p className="k-hint k-pad">
                {data.bills.length > 0
                  ? "Every bill for this month is paid."
                  : "No bills are expected this month."}
              </p>
            )}
          </section>

          <section className="k-card">
            <CardHead title="Where it went">
              <Link className="k-link" href={`/insights${keep}`}>
                Insights
              </Link>
            </CardHead>
            {categories.length > 0 ? (
              <ul className="k-list k-bars">
                {categories.slice(0, 6).map((item) => (
                  <li key={item.id ?? item.label}>
                    <Icon name={categoryIcon(item.label)} size={17} />
                    <div className="k-meter-row">
                      <span className="k-meter-row__top">
                        {item.id ? (
                          <Link href={`/categories/${item.id}${keep}`}>
                            {item.label}
                          </Link>
                        ) : (
                          <span>{item.label}</span>
                        )}
                        <span className="k-num">{money(item.amount)}</span>
                      </span>
                      <Meter
                        ratio={top > 0 ? Number(item.amount) / top : 0}
                        label={`${item.label} compared with the largest category`}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="k-hint">Nothing spent in a category yet.</p>
            )}
          </section>

          {data.goals.length > 0 ? (
            <section className="k-card">
              <CardHead title="Savings goals">
                <Link className="k-link" href="/piggy-banks">
                  All
                </Link>
              </CardHead>
              <div className="k-meters">
                {data.goals.slice(0, 4).map((goal) => {
                  const target = Number(goal.targetAmount);
                  return (
                    <Link
                      key={goal.id}
                      className="k-meter-row"
                      href={`/piggy-banks/${goal.id}`}
                    >
                      <span className="k-meter-row__top">
                        <span>{goal.name}</span>
                        <span className="k-num k-muted">
                          {money(
                            goal.currentAmount,
                            goal.currencyCode,
                            goal.decimalPlaces,
                          )}
                        </span>
                      </span>
                      <Meter
                        ratio={
                          target > 0 ? Number(goal.currentAmount) / target : 1
                        }
                        label={`${goal.name} saved`}
                      />
                    </Link>
                  );
                })}
              </div>
            </section>
          ) : null}

          <section className="k-card k-card--flush">
            <CardHead title="Accounts">
              <Link className="k-link" href="/accounts">
                All
              </Link>
            </CardHead>
            <ul className="k-list k-accounts">
              {data.accounts.slice(0, 8).map((account) => (
                <li key={account.id}>
                  <Link href={`/accounts/${account.id}`}>
                    <span>{account.name}</span>
                    <span className="k-num">
                      {money(
                        account.currentBalance,
                        account.currencyCode,
                        account.decimalPlaces,
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
