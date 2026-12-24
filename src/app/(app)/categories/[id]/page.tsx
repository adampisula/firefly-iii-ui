import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/kit/page";
import { pageNumber } from "@/components/kit/pages";
import { PeriodNav } from "@/components/kit/period-nav";
import { SheetButton } from "@/components/kit/sheet-button";
import { CategoryForm, DeleteCategory } from "@/features/classification/forms";
import { History } from "@/features/classification/history";
import { getCategory } from "@/features/classification/service";
import { FeedCard } from "@/features/transactions/feed-card";
import { loadFeed, NO_FILTERS } from "@/features/transactions/query";
import { openPage, type SearchParams } from "@/lib/page-context";
import { resolvePeriod } from "@/lib/period";

export const metadata: Metadata = { title: "Category" };

export default async function CategoryPage({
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
  const category = await getCategory(client, id);
  if (!category) notFound();
  const feed = await loadFeed(
    client,
    { ...NO_FILTERS, category: category.name },
    period,
    pageNumber(query.page),
  );

  return (
    <div className="k-page">
      <PageHead
        title={category.name}
        lede={category.notes ?? undefined}
        back={{ href: "/categories", label: "Categories" }}
      >
        <PeriodNav period={period.key} today={today} />
        <SheetButton label="Edit" title="Edit category" icon="edit">
          <CategoryForm category={category} />
        </SheetButton>
        <DeleteCategory id={id} name={category.name} />
      </PageHead>
      <History
        client={client}
        id={id}
        kind="category"
        period={period}
        today={today}
      />
      <FeedCard
        feed={feed}
        period={period}
        today={today}
        path={`/categories/${id}`}
        params={query}
        add={{ category: category.name }}
        navigator={false}
      />
    </div>
  );
}
