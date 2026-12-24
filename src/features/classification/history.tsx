import { FlowChart } from "@/components/kit/charts";
import { MoneyDisplay } from "@/components/kit/money";
import { getPrimaryCurrency } from "@/features/analysis/months";
import {
  getInsight,
  type ApiClient,
  type InsightOperation,
} from "@/features/analysis/service";
import { absolute, addAmounts } from "@/lib/finance/decimal";
import { monthsEnding, type Period } from "@/lib/period";

/** Twelve months of money in and out for one category or tag. */
export async function History({
  client,
  id,
  kind,
  period,
  today,
}: {
  client: ApiClient;
  id: string;
  kind: "category" | "tag";
  period: Period;
  today: string;
}) {
  const months = monthsEnding(period, 12, today);
  const read = (operation: InsightOperation) =>
    Promise.all(
      months.map(async (month) =>
        (await getInsight(client, operation, month.start, month.end)).filter(
          (point) => point.id === id,
        ),
      ),
    );
  const [primary, spent, earned] = await Promise.all([
    getPrimaryCurrency(client),
    read(`insight.expense.${kind}`),
    read(`insight.income.${kind}`),
  ]);
  const used = [...spent, ...earned].flat();
  const currency = used.some((point) => point.currencyCode === primary.code)
    ? primary.code
    : (used[0]?.currencyCode ?? primary.code);
  const places =
    used.find((point) => point.currencyCode === currency)?.decimalPlaces ??
    primary.decimalPlaces;
  const amounts = (lists: typeof spent) =>
    lists.map((points) =>
      absolute(
        points.find((point) => point.currencyCode === currency)?.value ?? "0",
      ),
    );
  const out = amounts(spent);
  const into = amounts(earned);
  const both = into.some((value) => /[1-9]/.test(value));
  const only = both && !out.some((value) => /[1-9]/.test(value));
  const main = only ? into : out;
  const sum = addAmounts(main, places);
  const active = main.filter((value) => /[1-9]/.test(value)).length;
  const money = (amount: string) => (
    <MoneyDisplay amount={amount} currency={currency} decimalPlaces={places} />
  );
  return (
    <section className="k-card">
      <div className="k-figures">
        <div className="k-figure">
          <span>
            {only ? "Received" : "Spent"} in{" "}
            {period.kind === "month"
              ? months[11].label
              : "the last month shown"}
          </span>
          <strong className="k-hero k-num">{money(main[11])}</strong>
        </div>
        <div className="k-figure k-figure--low">
          <span>Last 12 months</span>
          <strong className="k-num">{money(sum)}</strong>
        </div>
        {active > 1 ? (
          <div className="k-figure k-figure--low">
            <span>Per month with any</span>
            <strong className="k-num">
              {money((Number(sum) / active).toFixed(places))}
            </strong>
          </div>
        ) : null}
      </div>
      <FlowChart
        months={months.map((month, index) => ({
          key: month.key,
          label: month.label,
          income: into[index],
          expense: main[index],
        }))}
        currency={currency}
        decimalPlaces={places}
        selected={period.kind === "month" ? period.key : undefined}
        single={!both || only ? (only ? "Received" : "Spent") : undefined}
        height={190}
      />
    </section>
  );
}
