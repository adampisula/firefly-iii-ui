import type { Metadata } from "next";
import Link from "next/link";
import { categoryIcon, Empty, PageHead } from "@/components/kit/page";
import { PeriodNav } from "@/components/kit/period-nav";
import { SheetButton } from "@/components/kit/sheet-button";
import { Icon } from "@/components/ui/icon";
import { MoneyDisplay } from "@/components/kit/money";
import { getInsight } from "@/features/analysis/service";
import { CategoryForm } from "@/features/classification/forms";
import { listCategories } from "@/features/classification/service";
import { absolute } from "@/lib/finance/decimal";
import { openPage, settle, type SearchParams } from "@/lib/page-context";
import { resolvePeriod } from "@/lib/period";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { client, today } = await openPage();
  const period = resolvePeriod((await searchParams).period, today);
  const [categories, spent, earned] = await Promise.all([
    listCategories(client),
    settle(
      getInsight(client, "insight.expense.category", period.start, period.end),
      [],
    ),
    settle(
      getInsight(client, "insight.income.category", period.start, period.end),
      [],
    ),
  ]);
  const rows = categories
    .map((category) => {
      const own = (points: typeof spent) =>
        points.filter((point) => point.id === category.id);
      return {
        category,
        spent: own(spent),
        earned: own(earned),
        rank: own(spent).reduce(
          (sum, point) => sum + Math.abs(Number(point.value)),
          0,
        ),
      };
    })
    .sort(
      (left, right) =>
        right.rank - left.rank ||
        right.earned.length - left.earned.length ||
        left.category.name.localeCompare(right.category.name),
    );
  const add = (
    <SheetButton label="Add category">
      <CategoryForm />
    </SheetButton>
  );
  const keep =
    period.current && period.kind === "month" ? "" : `?period=${period.key}`;

  return (
    <div className="k-page">
      <PageHead title="Categories">
        <PeriodNav period={period.key} today={today} />
        {add}
      </PageHead>
      <section className="k-card k-card--flush">
        {rows.length === 0 ? (
          <Empty icon="tag" title="No categories yet" action={add}>
            Categories such as groceries, rent and salary show where your money
            goes.
          </Empty>
        ) : (
          <ul className="k-list">
            {rows.map(({ category, spent: out, earned: into }) => (
              <li className="k-item" key={category.id}>
                <span className="k-ico" aria-hidden="true">
                  <Icon name={categoryIcon(category.name)} size={19} />
                </span>
                <div className="k-item__main">
                  <Link
                    className="k-item__title"
                    href={`/categories/${category.id}${keep}`}
                  >
                    {category.name}
                  </Link>
                </div>
                <div className="k-item__end k-num">
                  {out.map((point) => (
                    <MoneyDisplay
                      key={`out-${point.currencyCode}`}
                      amount={absolute(point.value)}
                      currency={point.currencyCode}
                      decimalPlaces={point.decimalPlaces}
                    />
                  ))}
                  {into.map((point) => (
                    <span className="k-pos" key={`in-${point.currencyCode}`}>
                      <MoneyDisplay
                        amount={point.value}
                        currency={point.currencyCode}
                        decimalPlaces={point.decimalPlaces}
                        signed
                      />
                    </span>
                  ))}
                  {out.length + into.length === 0 ? (
                    <span className="k-muted">–</span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
