import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddButton } from "@/components/kit/add-button";
import { CardHead, Empty, PageHead } from "@/components/kit/page";
import { pageNumber, Pages } from "@/components/kit/pages";
import { SheetButton } from "@/components/kit/sheet-button";
import { MoneyDisplay } from "@/components/kit/money";
import { listObjectGroups } from "@/features/classification/service";
import { currencyChoices } from "@/features/currencies/choices";
import { BillForm, DeleteBill } from "@/features/subscriptions/bill-form";
import {
  frequencyLabel,
  getBill,
  getBillRelated,
  yearlyCost,
} from "@/features/subscriptions/service";
import { FeedList } from "@/features/transactions/feed-list";
import { toFeed } from "@/features/transactions/query";
import { tidyAmount } from "@/lib/finance/decimal";
import { openPage, settle, type SearchParams } from "@/lib/page-context";
import { longDay, relativeDays } from "@/lib/period";

export const metadata: Metadata = { title: "Subscription" };

export default async function SubscriptionPage({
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
  const [bill, related, currencies, groups] = await Promise.all([
    getBill(client, id),
    getBillRelated(client, id, pageNumber(query.page)),
    currencyChoices(client),
    settle(listObjectGroups(client), []),
  ]);
  if (!bill) notFound();
  const feed = toFeed(related.transactions);
  const fixed = Number(bill.amountMin) === Number(bill.amountMax);
  const money = (amount: string) => (
    <MoneyDisplay
      amount={amount}
      currency={bill.currencyCode}
      decimalPlaces={bill.decimalPlaces}
    />
  );
  const next = bill.active ? bill.nextExpectedMatch?.slice(0, 10) : undefined;
  const facts: [string, React.ReactNode][] = [
    ...(next
      ? [
          [
            "Next payment",
            `${longDay(next)}, ${relativeDays(next, today)}`,
          ] as [string, string],
        ]
      : []),
    ["Repeats", frequencyLabel(bill)],
    [
      "Cost per year",
      <>About {money(yearlyCost(bill).toFixed(bill.decimalPlaces))}</>,
    ],
    ...(bill.objectGroupTitle
      ? [["Group", bill.objectGroupTitle] as [string, string]]
      : []),
    ...(bill.extensionDate
      ? [
          ["Cancel or renew before", longDay(bill.extensionDate)] as [
            string,
            string,
          ],
        ]
      : []),
    ...(bill.endDate
      ? [["Contract ends", longDay(bill.endDate)] as [string, string]]
      : []),
    ...(bill.notes ? [["Notes", bill.notes] as [string, string]] : []),
  ];

  return (
    <div className="k-page">
      <PageHead
        title={bill.name}
        lede={bill.active ? undefined : "Cancelled"}
        back={{ href: "/subscriptions", label: "Subscriptions" }}
      >
        {bill.active ? (
          <AddButton
            label="Add payment"
            primary
            request={{
              billId: id,
              description: bill.name,
              amount: fixed ? tidyAmount(bill.amountMax) : "",
            }}
          />
        ) : null}
        <SheetButton label="Edit" title="Edit subscription" icon="edit">
          <BillForm
            bill={bill}
            currencies={currencies}
            groups={groups.map((group) => group.title)}
            today={today}
          />
        </SheetButton>
        <DeleteBill id={id} name={bill.name} />
      </PageHead>

      <div className="k-grid k-grid--2">
        <section className="k-card">
          <div className="k-figure">
            <span>{fixed ? "Amount" : "Between"}</span>
            <strong className="k-hero k-num">
              {fixed ? (
                money(bill.amountMax)
              ) : (
                <>
                  {money(bill.amountMin)} – {money(bill.amountMax)}
                </>
              )}
            </strong>
          </div>
          <dl className="k-facts k-facts--after">
            {facts.map(([label, content]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{content}</dd>
              </div>
            ))}
          </dl>
        </section>
        <div className="k-stack">
          <section className="k-card">
            <CardHead title="Recognised automatically" />
            {related.rules.length > 0 ? (
              <ul className="k-list k-lines">
                {related.rules.map((rule) => (
                  <li key={rule.id}>
                    <Link href={`/rules/${rule.id}`}>{rule.title}</Link>
                    <span className="k-muted k-small">
                      {rule.active ? "On" : "Off"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="k-form">
                <p className="k-hint">
                  No rule links payments to this subscription yet. Until then,
                  choose it yourself when you add a payment.
                </p>
                <div>
                  <Link
                    className="k-btn"
                    href={`/rules/new?bill=${encodeURIComponent(bill.name)}`}
                  >
                    Make a rule
                  </Link>
                </div>
              </div>
            )}
          </section>
          {related.attachments.length > 0 ? (
            <section className="k-card">
              <CardHead title="Files" />
              <ul className="k-list k-lines">
                {related.attachments.map((file) => (
                  <li key={file.id}>
                    <a href={`/api/attachments/${file.id}/download`}>
                      {file.title || file.filename}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>

      <section className="k-card k-card--feed">
        <div className="k-card__head k-card__head--pad">
          <h2>Payments</h2>
        </div>
        {feed.items.length > 0 ? (
          <FeedList items={feed.items} today={today} />
        ) : (
          <Empty icon="calendar" title="No payments yet">
            Payments show up here once they are linked to this subscription.
          </Empty>
        )}
      </section>
      <Pages
        path={`/subscriptions/${id}`}
        params={query}
        page={feed.page}
        pages={feed.pages}
      />
    </div>
  );
}
