import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { CardHead, Notice, PageHead } from "@/components/kit/page";
import { Icon } from "@/components/ui/icon";
import { MoneyDisplay } from "@/components/kit/money";
import {
  DetailActions,
  FilesCard,
  LinksCard,
} from "@/features/transactions/detail-panels";
import { toFeedItem } from "@/features/transactions/feed";
import {
  getJournalLinks,
  getTransactionAttachments,
  getTransactionGroup,
  getTransactionJournalGroup,
  getTransactionPiggyEvents,
  type TransactionJournalView,
} from "@/features/transactions/service";
import { listLinkTypes } from "@/features/transaction-actions/service";
import { openPage, settle } from "@/lib/page-context";
import { friendlyDay, longDay } from "@/lib/period";

export const metadata: Metadata = { title: "Transaction" };

const KINDS: Readonly<Record<string, string>> = {
  withdrawal: "Expense",
  deposit: "Income",
  transfer: "Transfer",
  "opening balance": "Opening balance",
  reconciliation: "Balance correction",
};

function Party({ id, name }: { id: string; name: string }) {
  return id ? <Link href={`/accounts/${id}`}>{name}</Link> : name;
}

/** Everything about one part, leaving out what was never filled in. */
function facts(row: TransactionJournalView): [string, ReactNode][] {
  const list: [string, ReactNode][] = [
    ["From", <Party key="s" id={row.sourceId} name={row.sourceName} />],
    ["To", <Party key="d" id={row.destinationId} name={row.destinationName} />],
    [
      "Category",
      row.categoryId ? (
        <Link href={`/categories/${row.categoryId}`}>{row.categoryName}</Link>
      ) : null,
    ],
    [
      "Budget",
      row.budgetId ? (
        <Link href={`/budgets/${row.budgetId}`}>{row.budgetName}</Link>
      ) : null,
    ],
    [
      "Subscription",
      row.billId ? (
        <Link href={`/subscriptions/${row.billId}`}>{row.billName}</Link>
      ) : null,
    ],
    [
      "Tags",
      row.tags.length > 0 ? (
        <span className="k-actions k-actions--end">
          {row.tags.map((tag) => (
            <Link
              key={tag}
              className="k-chip"
              href={`/transactions?period=all&tag=${encodeURIComponent(tag)}`}
            >
              {tag}
            </Link>
          ))}
        </span>
      ) : null,
    ],
    [
      "Other currency",
      row.foreignAmount && row.foreignCurrencyCode ? (
        <MoneyDisplay
          amount={row.foreignAmount}
          currency={row.foreignCurrencyCode}
          decimalPlaces={row.foreignDecimalPlaces}
        />
      ) : null,
    ],
    ["Notes", row.notes ? <span className="k-pre">{row.notes}</span> : null],
    ...(
      [
        ["Booked", row.bookDate],
        ["Processed", row.processDate],
        ["Due", row.dueDate],
        ["Paid", row.paymentDate],
        ["Invoiced", row.invoiceDate],
        ["Interest date", row.interestDate],
      ] as const
    ).map(
      ([label, date]) =>
        [label, date ? longDay(date) : null] as [string, ReactNode],
    ),
    ["Reference", row.internalReference],
    ["External ID", row.externalId],
    [
      "Created by",
      row.recurrenceId ? (
        <Link href={`/recurrences/${row.recurrenceId}`}>
          A recurring transaction
        </Link>
      ) : null,
    ],
  ];
  return list.filter(([, value]) => value !== null && value !== "");
}

function fileSize(bytes: number): string {
  return bytes >= 1_000_000
    ? `${(bytes / 1_000_000).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1000))} kB`;
}

export default async function TransactionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const { client, today } = await openPage();
  const group = await getTransactionGroup(client, id);
  const item = group ? toFeedItem(group) : null;
  if (!group || !item) notFound();
  const first = group.journals[0];
  const split = group.journals.length > 1;
  const [files, savings, linkTypes, rawLinks] = await Promise.all([
    settle(getTransactionAttachments(client, id), []),
    settle(getTransactionPiggyEvents(client, id), []),
    settle(listLinkTypes(client), []),
    Promise.all(
      group.journals.map((row) =>
        settle(getJournalLinks(client, row.journalId), []),
      ),
    ),
  ]);
  const own = new Set(group.journals.map((row) => row.journalId));
  const links = await Promise.all(
    [...new Map(rawLinks.flat().map((link) => [link.id, link])).values()].map(
      async (link) => {
        const inward = own.has(link.inwardId);
        const type = linkTypes.find((entry) => entry.id === link.linkTypeId);
        const other = inward ? link.outwardId : link.inwardId;
        const target = await settle(
          getTransactionJournalGroup(client, other),
          null,
        );
        return {
          id: link.id,
          phrase: (inward ? type?.inward : type?.outward) ?? "relates to",
          href: `/transactions/${target?.id ?? id}`,
          title: target
            ? `${target.title}, ${friendlyDay(target.journals[0].date, today)}`
            : "Unavailable transaction",
        };
      },
    ),
  );

  const payee =
    item.type === "withdrawal"
      ? first.destinationName
      : item.type === "deposit"
        ? first.sourceName
        : null;
  const ruleHref =
    !split && payee && first.categoryName
      ? `/rules/new?${new URLSearchParams({ payee, category: first.categoryName })}`
      : null;

  return (
    <div className="k-page k-narrow">
      <PageHead
        title={item.title}
        lede={`${KINDS[item.type] ?? item.type} · ${longDay(item.date)}`}
        back={{ href: "/transactions", label: "Transactions" }}
      />
      <section className="k-card">
        <p className={`k-hero k-num${item.type === "deposit" ? " k-pos" : ""}`}>
          <MoneyDisplay
            amount={item.amount}
            currency={item.currencyCode}
            decimalPlaces={item.decimalPlaces}
            signed={item.type === "deposit"}
          />
        </p>
        <DetailActions
          id={id}
          title={item.title}
          editable={item.type in KINDS && !/balance|recon/.test(item.type)}
          reconciled={item.reconciled}
        />
        {split ? null : (
          <dl className="k-facts k-facts--after">
            {facts(first).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {ruleHref ? (
          <Link className="k-btn k-btn--sm" href={ruleHref}>
            <Icon name="bolt" size={16} />
            Always use {first.categoryName} for {payee}
          </Link>
        ) : null}
      </section>
      {split
        ? [...group.journals]
            .sort((a, b) => Number(a.journalId) - Number(b.journalId))
            .map((row) => (
              <section className="k-card" key={row.journalId}>
                <CardHead title={row.description}>
                  <strong className="k-num">
                    <MoneyDisplay
                      amount={row.amount}
                      currency={row.currencyCode}
                      decimalPlaces={row.decimalPlaces}
                    />
                  </strong>
                </CardHead>
                <dl className="k-facts">
                  {facts(row).map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))
        : null}
      {savings.length > 0 ? (
        <Notice icon="target">
          This also moved money for{" "}
          {savings
            .map((event) => event.piggyBankName ?? "a savings goal")
            .join(", ")}
          .
        </Notice>
      ) : null}
      <FilesCard
        journalId={first.journalId}
        files={files.map((file) => ({
          id: file.id,
          title: file.title || file.filename || "File",
          detail: fileSize(file.size),
        }))}
      />
      <LinksCard
        journalId={first.journalId}
        links={links}
        phrases={linkTypes.flatMap((type) => [
          { value: `${type.id}:inward`, label: type.inward },
          { value: `${type.id}:outward`, label: type.outward },
        ])}
      />
    </div>
  );
}
