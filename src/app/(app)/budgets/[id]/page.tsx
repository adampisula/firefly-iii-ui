import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FlowChart } from "@/components/kit/charts";
import { CardHead, Meter, PageHead } from "@/components/kit/page";
import { pageNumber } from "@/components/kit/pages";
import { PeriodNav } from "@/components/kit/period-nav";
import { SheetButton } from "@/components/kit/sheet-button";
import { MoneyDisplay } from "@/components/kit/money";
import {
  BudgetForm,
  DeleteBudget,
  LimitEditor,
} from "@/features/budgets/budget-form";
import { budgetLines, budgetTone, monthPace } from "@/features/budgets/month";
import {
  AUTO_BUDGET_TYPES,
  getBudget,
  listBudgets,
  listLimitsInRange,
} from "@/features/budgets/service";
import { currencyChoices } from "@/features/currencies/choices";
import { FeedCard } from "@/features/transactions/feed-card";
import { loadFeed, NO_FILTERS } from "@/features/transactions/query";
import { absolute } from "@/lib/finance/decimal";
import { openPage, settle, type SearchParams } from "@/lib/page-context";
import {
  asMonth,
  daysBetween,
  longDay,
  monthsEnding,
  resolvePeriod,
} from "@/lib/period";

export const metadata: Metadata = { title: "Budget" };

export default async function BudgetPage({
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
  const period = asMonth(resolvePeriod(query.period, today), today);
  const budget = await getBudget(client, id);
  if (!budget) notFound();
  const months = monthsEnding(period, 12, today);
  const [limits, perMonth, feed, currencies] = await Promise.all([
    listLimitsInRange(client, months[0].start, period.end),
    Promise.all(
      months.map((month) =>
        listBudgets(client, month.start, month.end).then((list) =>
          list.filter((item) => item.id === id),
        ),
      ),
    ),
    settle(
      loadFeed(
        client,
        { ...NO_FILTERS, budget: budget.name },
        period,
        pageNumber(query.page),
      ),
      { items: [], total: 0, page: 1, pages: 1 },
    ),
    currencyChoices(client),
  ]);
  const history = months.flatMap(
    (month, index) =>
      budgetLines(
        perMonth[index].map((item) => ({ ...item, active: true })),
        limits.filter(
          (limit) => limit.start <= month.end && limit.end >= month.start,
        ),
        month,
      )[0] ?? [],
  );
  const line = history[history.length - 1];
  const pace = monthPace(period, today);
  const money = (amount: string) => (
    <MoneyDisplay
      amount={amount}
      currency={line.currencyCode}
      decimalPlaces={line.decimalPlaces}
    />
  );
  const over = line?.left?.startsWith("-");
  const daysLeft = period.current ? daysBetween(today, period.end) + 1 : 0;
  const custom =
    line?.limit &&
    (line.limit.start !== period.start || line.limit.end !== period.end);

  return (
    <div className="k-page">
      <PageHead
        title={budget.name}
        lede={
          budget.active
            ? budget.autoBudgetType === "none"
              ? undefined
              : AUTO_BUDGET_TYPES.find(
                  (item) => item.value === budget.autoBudgetType,
                )?.label
            : "Not in use"
        }
        back={{ href: "/budgets", label: "Budgets" }}
      >
        <PeriodNav period={period.key} today={today} monthsOnly />
        <SheetButton label="Edit" title="Edit budget" icon="edit">
          <BudgetForm budget={budget} currencies={currencies} />
        </SheetButton>
        <DeleteBudget id={id} name={budget.name} />
      </PageHead>

      {line ? (
        <div className="k-grid k-grid--2 k-grid--even">
          <section className="k-card k-form">
            <div className="k-figure">
              <span>
                {line.left === null
                  ? `Spent in ${period.label}`
                  : over
                    ? `Over the limit in ${period.label}`
                    : `Left in ${period.label}`}
              </span>
              <strong className={over ? "k-hero k-num k-neg" : "k-hero k-num"}>
                {money(line.left === null ? line.spent : absolute(line.left))}
              </strong>
              {daysLeft > 0 && line.left && !over ? (
                <small>
                  About{" "}
                  {money(
                    (Number(line.left) / daysLeft).toFixed(line.decimalPlaces),
                  )}{" "}
                  a day for {daysLeft} {daysLeft === 1 ? "day" : "days"}
                </small>
              ) : null}
            </div>
            {line.limit ? (
              <div className="k-meter-row">
                <span className="k-meter-row__top">
                  <span className="k-num">{money(line.spent)} spent</span>
                  <span className="k-num k-muted">
                    {Math.round((line.ratio ?? 0) * 100)}%
                  </span>
                </span>
                <Meter
                  ratio={line.ratio ?? 0}
                  label="Budget used"
                  tone={budgetTone(line.ratio, pace)}
                  marker={pace}
                />
              </div>
            ) : null}
            <div className="k-actions">
              <span className="k-muted">Limit</span>
              <LimitEditor
                budgetId={id}
                budgetName={budget.name}
                limit={line.limit}
                range={line.limit ?? period}
                currency={line.currencyCode}
                decimalPlaces={line.decimalPlaces}
              />
              {custom && line.limit ? (
                <span className="k-hint">
                  from {longDay(line.limit.start)} to {longDay(line.limit.end)}
                </span>
              ) : null}
            </div>
            {budget.notes ? <p className="k-pre">{budget.notes}</p> : null}
          </section>
          <section className="k-card">
            <CardHead title="Spent per month" />
            <FlowChart
              months={months.map((month, index) => ({
                key: month.key,
                label: month.label,
                expense: history[index]?.spent ?? "0",
              }))}
              currency={line.currencyCode}
              decimalPlaces={line.decimalPlaces}
              selected={period.key}
              single="Spent"
              height={170}
            />
          </section>
        </div>
      ) : null}

      <FeedCard
        feed={feed}
        period={period}
        today={today}
        path={`/budgets/${id}`}
        params={query}
        navigator={false}
      />
    </div>
  );
}
