import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/kit/page";
import { pageNumber } from "@/components/kit/pages";
import { SheetButton } from "@/components/kit/sheet-button";
import { DeleteTag, TagForm } from "@/features/classification/forms";
import { History } from "@/features/classification/history";
import { getTag } from "@/features/classification/service";
import { FeedCard } from "@/features/transactions/feed-card";
import { loadFeed, NO_FILTERS } from "@/features/transactions/query";
import { one, openPage, type SearchParams } from "@/lib/page-context";
import { resolvePeriod } from "@/lib/period";

export const metadata: Metadata = { title: "Tag" };

export default async function TagPage({
  params,
  searchParams,
}: {
  params: Promise<{ tag: string }>;
  searchParams: SearchParams;
}) {
  const name = decodeURIComponent((await params).tag);
  const { client, today } = await openPage();
  const query = await searchParams;
  // A tag usually marks one moment in time: start with everything.
  const period = resolvePeriod(one(query.period) ?? "all", today);
  const tag = await getTag(client, name);
  if (!tag) notFound();
  const feed = await loadFeed(
    client,
    { ...NO_FILTERS, tag: tag.tag },
    period,
    pageNumber(query.page),
  );
  return (
    <div className="k-page">
      <PageHead
        title={tag.tag}
        lede={tag.description ?? undefined}
        back={{ href: "/tags", label: "Tags" }}
      >
        <SheetButton label="Edit" title="Edit tag" icon="edit">
          <TagForm tag={tag} />
        </SheetButton>
        <DeleteTag tag={tag.tag} />
      </PageHead>
      <History
        client={client}
        id={tag.id}
        kind="tag"
        period={period}
        today={today}
      />
      <FeedCard
        feed={feed}
        period={period}
        today={today}
        path={`/tags/${encodeURIComponent(tag.tag)}`}
        params={query}
      />
    </div>
  );
}
