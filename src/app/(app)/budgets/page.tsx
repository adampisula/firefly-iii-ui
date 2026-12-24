import type { Metadata } from "next";
import Link from "next/link";
import { categoryIcon, Empty, Meter, PageHead } from "@/components/kit/page";
import { PeriodNav } from "@/components/kit/period-nav";
import { SheetButton } from "@/components/kit/sheet-button";
import { Icon } from "@/components/ui/icon";
import { MoneyDisplay } from "@/components/kit/money";
import { getInsight } from "@/features/analysis/service";
import {
  BudgetForm,
  CopyLimits,
  LimitEditor,
} from "@/features/budgets/budget-form";
import {
  budgetTone,
  loadBudgetMonth,
  monthPace,
  type BudgetLine,
} from "@/features/budgets/month";
import { listBudgets } from "@/features/budgets/service";
import { currencyChoices } from "@/features/currencies/choices";
import { absolute, addAmounts, negate } from "@/lib/finance/decimal";
import { openPage, settle, type SearchParams } from "@/lib/page-context";
import { asMonth, daysBetween, resolvePeriod, shiftPeriod } from "@/lib/period";

export const metadata: Metadata = { title: "Budgets" };

function summaries(lines: readonly BudgetLine[]) {
  const limited = lines.filter((line) => line.limit);
  return [...new Set(limited.map((line) => line.currencyCode))].map(
    (currency) => {
      const own = limited.filter((line) => line.currencyCode === currency);
      const places = own[0].decimalPlaces;
      const planned = addAmounts(
        own.map((line) => line.limit?.amount ?? "0"),
        places,
      );
      const spent = addAmounts(
        own.map((line) => line.spent),
        places,
      );
      return {
        currency,
        places,
        planned,
        spent,
        left: addAmounts([planned, negate(spent)], places),
      };
    },
  );
}

export default async function BudgetsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { client, today } = await openPage();
  const params = await searchParams;
  const period = asMonth(resolvePeriod(params.period, today), today);
  const before = shiftPeriod(period, -1, today) ?? period;
  const [lines, earlier, all, currencies, loose] = await Promise.all([
    loadBudgetMonth(client, period),
    settle(loadBudgetMonth(client, before), []),
    listBudgets(client),
    currencyChoices(client),
    settle(
      getInsight(client, "insight.expense.no-budget", period.start, period.end),
      [],
    ),
  ]);
  const pace = monthPace(period, today);
  const daysLeft = period.current ? daysBetween(today, period.end) + 1 : 0;
  const keep = period.current ? "" : `?period=${period.key}`;
  const copyable = lines.some(
    (line) =>
      !line.limit &&
      earlier.some((item) => item.budget.id === line.budget.id && item.limit),
  );
  const unused = all.filter((budget) => !budget.active);
  const totals = summaries(lines);
  const addBudget = (
    <SheetButton label="Add budget">
      <BudgetForm currencies={currencies} />
    </SheetButton>
  );

  return (
    <div className="k-page">
      <PageHead title="Budgets">
        <PeriodNav period={period.key} today={today} monthsOnly />
        {addBudget}
      </PageHead>

      {totals.map((total) => {
        const money = (amount: string) => (
          <MoneyDisplay
            amount={amount}
            currency={total.currency}
            decimalPlaces={total.places}
          />
        );
        const ratio = Number(total.spent) / Number(total.planned);
        const over = total.left.startsWith("-");
        const perDay =
          daysLeft > 0 && !over
            ? (Number(total.left) / daysLeft).toFixed(total.places)
            : null;
        return (
          <section
            className="k-card k-budget-sum"
            key={total.currency}
            aria-label={`All budgets in ${total.currency}`}
          >
            <div className="k-figure">
              <span>{over ? "Over all budgets" : "Left to spend"}</span>
              <strong className={over ? "k-hero k-num k-neg" : "k-hero k-num"}>
                {money(absolute(total.left))}
              </strong>
              {perDay ? (
                <small>
                  About {money(perDay)} a day for {daysLeft}{" "}
                  {daysLeft === 1 ? "day" : "days"}
                </small>
              ) : null}
            </div>
            <div className="k-meter-row">
              <span className="k-meter-row__top">
                <span className="k-num">{money(total.spent)} spent</span>
                <span className="k-num k-muted">of {money(total.planned)}</span>
              </span>
              <Meter
                ratio={ratio}
                label="Share of all budgets spent"
                tone={budgetTone(ratio, pace)}
                marker={pace}
              />
              {pace !== null ? (
                <span className="k-hint">
                  The line marks today. Bars past it are ahead of the month.
                </span>
              ) : null}
            </div>
          </section>
        );
      })}

      <section className="k-card k-card--flush">
        <div className="k-card__head">
          <h2>{period.label}</h2>
          {copyable ? (
            <CopyLimits period={period.key} from={before.label.split(" ")[0]} />
          ) : null}
        </div>
        {lines.length === 0 ? (
          <Empty icon="pie" title="No budgets yet" action={addBudget}>
            A budget is a limit for a kind of spending, such as groceries or
            eating out.
          </Empty>
        ) : (
          <ul className="k-list k-budgets">
            {lines.map((line) => {
              const tone = budgetTone(line.ratio, pace);
              const over = line.left?.startsWith("-");
              const last = earlier.find(
                (item) => item.budget.id === line.budget.id,
              );
              const money = (amount: string) => (
                <MoneyDisplay
                  amount={amount}
                  currency={line.currencyCode}
                  decimalPlaces={line.decimalPlaces}
                />
              );
              return (
                <li className="k-item k-budget" key={line.budget.id}>
                  <span className="k-ico" aria-hidden="true">
                    <Icon
                      name={categoryIcon(line.budget.name, "pie")}
                      size={19}
                    />
                  </span>
                  <div className="k-item__main">
                    <Link
                      className="k-item__title"
                      href={`/budgets/${line.budget.id}${keep}`}
                    >
                      {line.budget.name}
                    </Link>
                    <div className="k-item__sub">
                      <span className="k-num">{money(line.spent)} spent</span>
                    </div>
                  </div>
                  <div className="k-budget__limit">
                    <LimitEditor
                      budgetId={line.budget.id}
                      budgetName={line.budget.name}
                      limit={line.limit}
                      range={line.limit ?? period}
                      currency={line.currencyCode}
                      decimalPlaces={line.decimalPlaces}
                      hint={
                        last ? (
                          <>
                            {money(last.spent)} spent in{" "}
                            {before.label.split(" ")[0]}
                          </>
                        ) : undefined
                      }
                    />
                  </div>
                  <div className="k-item__end k-num">
                    {line.left === null ? null : (
                      <>
                        <span className={over ? "k-neg" : undefined}>
                          {money(absolute(line.left))}
                        </span>
                        <small>{over ? "over" : "left"}</small>
                      </>
                    )}
                  </div>
                  <div className="k-budget__bar">
                    {line.limit ? (
                      <Meter
                        ratio={line.ratio ?? 0}
                        label={`${line.budget.name} budget used`}
                        tone={tone}
                        marker={pace}
                      />
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {loose.length > 0 ? (
        <section className="k-card">
          <div
            className="k-actions"
            style={{ justifyContent: "space-between" }}
          >
            <span>
              {loose.map((item, index) => (
                <span key={item.currencyCode}>
                  {index > 0 ? " and " : ""}
                  <strong className="k-num">
                    <MoneyDisplay
                      amount={absolute(item.value)}
                      currency={item.currencyCode}
                      decimalPlaces={item.decimalPlaces}
                    />
                  </strong>
                </span>
              ))}{" "}
              was spent outside any budget
            </span>
            <Link
              className="k-link"
              href={`/transactions?budget=none${period.current ? "" : `&period=${period.key}`}`}
            >
              See what
            </Link>
          </div>
        </section>
      ) : null}

      {unused.length > 0 ? (
        <details className="k-details">
          <summary>
            {unused.length} not in use <Icon name="down" size={15} />
          </summary>
          <section className="k-card k-card--flush">
            <ul className="k-list k-accounts">
              {unused.map((budget) => (
                <li key={budget.id}>
                  <Link href={`/budgets/${budget.id}`}>
                    <span>{budget.name}</span>
                    <Icon name="chevR" size={16} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </details>
      ) : null}
    </div>
  );
}
