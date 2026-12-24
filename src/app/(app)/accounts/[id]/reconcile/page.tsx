import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Notice, PageHead } from "@/components/kit/page";
import { getAccount } from "@/features/accounts/service";
import { StatementCheck } from "@/features/accounts/statement-check";
import { loadUnreconciled } from "@/features/accounts/statement";
import { one, openPage, type SearchParams } from "@/lib/page-context";

export const metadata: Metadata = { title: "Check statement" };

export default async function StatementPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const { client, today } = await openPage();
  const asked = one((await searchParams).date) ?? "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : today;
  const [account, open] = await Promise.all([
    getAccount(client, id, date),
    loadUnreconciled(client, id, date),
  ]);
  if (!account || account.type !== "asset") notFound();

  return (
    <div className="k-page k-narrow">
      <PageHead
        title="Check statement"
        lede={`Compare ${account.name} with what your bank says. Tick what is on the statement until the difference is zero.`}
        back={{ href: `/accounts/${id}`, label: account.name }}
      />
      {open.total > open.items.length ? (
        <Notice tone="warn">
          There are {open.total} unchecked transactions and only the newest{" "}
          {open.items.length} are listed. Start with an earlier statement date.
        </Notice>
      ) : null}
      <StatementCheck
        key={`${date}-${open.items.length}`}
        accountId={id}
        date={date}
        today={today}
        balance={account.currentBalance || "0"}
        currency={account.currencyCode}
        decimalPlaces={account.decimalPlaces}
        items={open.items}
      />
    </div>
  );
}
