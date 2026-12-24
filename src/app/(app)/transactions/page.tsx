import type { Metadata } from "next";
import Link from "next/link";
import { AddButton } from "@/components/kit/add-button";
import { Empty, PageHead } from "@/components/kit/page";
import { PeriodNav } from "@/components/kit/period-nav";
import { loadEntryOptions } from "@/features/entry/server";
import { FeedFilterBar } from "@/features/transactions/feed-filters";
import { FeedList } from "@/features/transactions/feed-list";
import {
  loadFeed,
  NO_FILTERS,
  type FeedFilters,
} from "@/features/transactions/query";
import { one, openPage, settle, type SearchParams } from "@/lib/page-context";
import { resolvePeriod } from "@/lib/period";

export const metadata: Metadata = { title: "Transactions" };

const TYPES = new Set(["withdrawal", "deposit", "transfer"]);

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { client, today } = await openPage();
  const params = await searchParams;
  const period = resolvePeriod(params.period, today);
  const type = one(params.type) ?? "";
  const filters: FeedFilters = {
    q: (one(params.q) ?? "").slice(0, 200),
    type: TYPES.has(type) ? (type as FeedFilters["type"]) : "",
    category: one(params.category) ?? "",
    accountId: one(params.account) ?? "",
    budget: one(params.budget) ?? "",
    tag: one(params.tag) ?? "",
  };
  const page = Math.max(1, Number.parseInt(one(params.page) ?? "1", 10) || 1);
  const [feed, options, open] = await Promise.all([
    loadFeed(client, filters, period, page),
    loadEntryOptions(client),
    settle(
      loadFeed(client, { ...NO_FILTERS, category: "none" }, period, 1, 1).then(
        (result) => result.total,
      ),
      0,
    ),
  ]);
  const filtered = Object.values(filters).some(Boolean);
  const href = (target: number, changes: Record<string, string> = {}) => {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      const single = one(value);
      if (single && key !== "page") next.set(key, single);
    }
    if (target > 1) next.set("page", String(target));
    for (const [key, value] of Object.entries(changes)) next.set(key, value);
    return `/transactions?${next}`;
  };

  return (
    <div className="k-page">
      <PageHead
        title="Transactions"
        lede={`${feed.total} ${feed.total === 1 ? "transaction" : "transactions"}${filtered ? " found" : ""}`}
      >
        <PeriodNav period={period.key} today={today} />
      </PageHead>
      <FeedFilterBar
        categories={options.categories}
        accounts={options.accounts}
        budgets={options.budgets.map((budget) => budget.name)}
        uncategorised={open}
      />
      <section className="k-card k-card--feed" aria-label="Transactions">
        {feed.items.length > 0 ? (
          <FeedList
            items={feed.items}
            today={today}
            categories={options.categories}
            budgets={options.budgets}
            selectable
            heading="h2"
          />
        ) : filters.category === "none" ? (
          <Empty icon="check" title="Everything has a category">
            Nothing left to sort in {period.label}.
          </Empty>
        ) : filtered ? (
          <Empty
            icon="search"
            title="No matches"
            action={
              period.kind === "all" ? undefined : (
                <Link className="k-btn" href={href(1, { period: "all" })}>
                  Search all time
                </Link>
              )
            }
          >
            No transaction in {period.label} fits these filters.
          </Empty>
        ) : (
          <Empty
            icon="swap"
            title={`Nothing in ${period.label}`}
            action={<AddButton />}
          >
            Transactions you add or import show up here.
          </Empty>
        )}
      </section>
      {feed.pages > 1 ? (
        <nav className="k-pages" aria-label="Pages">
          {page > 1 ? (
            <Link className="k-btn" href={href(page - 1)}>
              Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="k-muted">
            Page {feed.page} of {feed.pages}
          </span>
          {page < feed.pages ? (
            <Link className="k-btn" href={href(page + 1)}>
              Older
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
