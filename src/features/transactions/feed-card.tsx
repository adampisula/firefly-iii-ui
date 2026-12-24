import { AddButton } from "@/components/kit/add-button";
import { Empty } from "@/components/kit/page";
import { PeriodNav } from "@/components/kit/period-nav";
import { Pages } from "@/components/kit/pages";
import type { AddRequest } from "@/features/entry/draft";
import type { Period } from "@/lib/period";
import { FeedList } from "./feed-list";
import type { Feed } from "./query";

/** The transactions that belong to an account, category, tag or budget. */
export function FeedCard({
  feed,
  period,
  today,
  path,
  params,
  add,
  title = "Transactions",
  navigator = true,
}: {
  feed: Feed;
  period: Period;
  today: string;
  path: string;
  params: Record<string, string | string[] | undefined>;
  add?: AddRequest;
  title?: string;
  /** False when the page already has a period navigator. */
  navigator?: boolean;
}) {
  return (
    <div className="k-stack">
      <section className="k-card k-card--feed">
        <div className="k-card__head k-card__head--pad">
          <h2>{title}</h2>
          {navigator ? <PeriodNav period={period.key} today={today} /> : null}
        </div>
        {feed.items.length > 0 ? (
          <FeedList items={feed.items} today={today} />
        ) : (
          <Empty
            icon="swap"
            title={`Nothing in ${period.label}`}
            action={add ? <AddButton request={add} /> : undefined}
          >
            Choose another period to look further back.
          </Empty>
        )}
      </section>
      <Pages path={path} params={params} page={feed.page} pages={feed.pages} />
    </div>
  );
}
