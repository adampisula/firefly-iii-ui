import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Notice, PageHead } from "@/components/kit/page";
import { draftFromGroup } from "@/features/entry/draft";
import { EntryPage } from "@/features/entry/entry-page";
import { loadEntryOptions } from "@/features/entry/server";
import { getTransactionGroup } from "@/features/transactions/service";
import { openPage } from "@/lib/page-context";

export const metadata: Metadata = { title: "Edit transaction" };

export default async function EditTransactionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const { client } = await openPage();
  const [options, group] = await Promise.all([
    loadEntryOptions(client),
    getTransactionGroup(client, id),
  ]);
  if (!group) notFound();
  const initial = draftFromGroup(group);
  if (!initial) redirect(`/transactions/${id}`);
  // Archived accounts are not offered for new entries but must stay selectable.
  const own = initial.type === "deposit" ? "destination" : "source";
  const missing = group.journals.flatMap((row) => [
    { id: row[`${own}Id`], name: row[`${own}Name`] },
    ...(initial.type === "transfer"
      ? [{ id: row.destinationId, name: row.destinationName }]
      : []),
  ]);
  for (const account of missing)
    if (!options.accounts.some((item) => item.id === account.id))
      options.accounts = [
        ...options.accounts,
        {
          ...account,
          type: "asset",
          role: null,
          balance: "0",
          currencyCode: initial.currencyCode,
          decimalPlaces: group.journals[0].decimalPlaces,
        },
      ];

  return (
    <div className="k-page k-narrow">
      <PageHead
        title="Edit transaction"
        back={{ href: `/transactions/${id}`, label: group.title }}
      />
      {group.journals.some((row) => row.reconciled) ? (
        <Notice icon="lock">
          This transaction is reconciled with a bank statement. Changing the
          amount, date or account can make that statement stop matching.
        </Notice>
      ) : null}
      <section className="k-card">
        <EntryPage
          options={options}
          initial={initial}
          back={`/transactions/${id}`}
        />
      </section>
    </div>
  );
}
