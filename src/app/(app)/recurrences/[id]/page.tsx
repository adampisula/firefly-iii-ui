import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Empty, PageHead } from "@/components/kit/page";
import { pageNumber, Pages } from "@/components/kit/pages";
import { SheetButton } from "@/components/kit/sheet-button";
import { MoneyDisplay } from "@/components/kit/money";
import { recurrenceChoices } from "@/features/recurrences/choices";
import {
  CreateNow,
  DeleteRecurrence,
  RecurrenceForm,
} from "@/features/recurrences/recurrence-form";
import {
  getRecurrence,
  recurrenceParties,
  recurrenceTransactions,
  repeatLabel,
} from "@/features/recurrences/service";
import { FeedList } from "@/features/transactions/feed-list";
import { toFeed } from "@/features/transactions/query";
import { openPage, type SearchParams } from "@/lib/page-context";
import { addDays, friendlyDay, longDay } from "@/lib/period";

export const metadata: Metadata = { title: "Recurring transaction" };

export default async function RecurrencePage({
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
  const [recurrence, choices, list] = await Promise.all([
    getRecurrence(client, id),
    recurrenceChoices(client),
    recurrenceTransactions(client, id, pageNumber(query.page)),
  ]);
  if (!recurrence) notFound();
  const feed = toFeed(list);
  const line = recurrence.transactions[0];
  const upcoming = recurrence.active
    ? recurrence.upcoming.filter((date) => date >= today).slice(0, 5)
    : [];
  return (
    <div className="k-page">
      <PageHead
        title={recurrence.title}
        lede={recurrence.active ? undefined : "Turned off"}
        back={{ href: "/recurrences", label: "Recurring transactions" }}
      >
        {upcoming[0] ? (
          <CreateNow id={id} date={upcoming[0]} label={longDay(upcoming[0])} />
        ) : null}
        <SheetButton
          label="Edit"
          title="Edit recurring transaction"
          icon="edit"
        >
          <RecurrenceForm
            recurrence={recurrence}
            choices={choices}
            tomorrow={addDays(today, 1)}
          />
        </SheetButton>
        <DeleteRecurrence id={id} title={recurrence.title} />
      </PageHead>
      <section className="k-card">
        {line ? (
          <div className="k-figure">
            <span>
              {repeatLabel(recurrence)}, {recurrenceParties(recurrence)}
            </span>
            <strong className="k-hero k-num">
              <MoneyDisplay
                amount={line.amount}
                currency={line.currencyCode}
                decimalPlaces={line.decimalPlaces}
              />
            </strong>
          </div>
        ) : null}
        <dl className="k-facts k-facts--after">
          {upcoming.length > 0 ? (
            <div>
              <dt>Next dates</dt>
              <dd>
                {upcoming.map((date) => friendlyDay(date, today)).join(", ")}
              </dd>
            </div>
          ) : null}
          {recurrence.repeatUntil ? (
            <div>
              <dt>Stops after</dt>
              <dd>{longDay(recurrence.repeatUntil)}</dd>
            </div>
          ) : null}
          {line?.categoryName ? (
            <div>
              <dt>Category</dt>
              <dd>{line.categoryName}</dd>
            </div>
          ) : null}
          {recurrence.notes ? (
            <div>
              <dt>Notes</dt>
              <dd>{recurrence.notes}</dd>
            </div>
          ) : null}
        </dl>
      </section>
      <section className="k-card k-card--feed">
        <div className="k-card__head k-card__head--pad">
          <h2>Created so far</h2>
        </div>
        {feed.items.length > 0 ? (
          <FeedList items={feed.items} today={today} />
        ) : (
          <Empty icon="repeat" title="Nothing yet">
            The first one appears once its day has come.
          </Empty>
        )}
      </section>
      <Pages
        path={`/recurrences/${id}`}
        params={query}
        page={feed.page}
        pages={feed.pages}
      />
    </div>
  );
}
