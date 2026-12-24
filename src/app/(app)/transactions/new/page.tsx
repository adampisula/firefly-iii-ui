import type { Metadata } from "next";
import { PageHead } from "@/components/kit/page";
import {
  draftFromGroup,
  startDraft,
  type EntryType,
} from "@/features/entry/draft";
import { EntryPage } from "@/features/entry/entry-page";
import { loadEntryOptions } from "@/features/entry/server";
import { getTransactionGroup } from "@/features/transactions/service";
import { one, openPage, settle, type SearchParams } from "@/lib/page-context";

export const metadata: Metadata = { title: "New transaction" };

export default async function NewTransactionPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { client } = await openPage();
  const params = await searchParams;
  const copy = one(params.copy) ?? "";
  const type = one(params.type) ?? "";
  const [options, source] = await Promise.all([
    loadEntryOptions(client),
    /^\d+$/.test(copy) ? settle(getTransactionGroup(client, copy), null) : null,
  ]);
  const original = source ? draftFromGroup(source) : null;
  const initial = original
    ? {
        ...original,
        groupId: undefined,
        date: options.today,
        rows: original.rows.map((row) => ({ ...row, journalId: undefined })),
      }
    : startDraft(options, {
        type: ["withdrawal", "deposit", "transfer"].includes(type)
          ? (type as EntryType)
          : undefined,
        accountId: one(params.account),
      });
  return (
    <div className="k-page k-narrow">
      <PageHead
        title={original ? "Copy transaction" : "Add transaction"}
        lede={
          original
            ? "Dated today. Nothing is saved until you press Save."
            : undefined
        }
        back={{ href: "/transactions", label: "Transactions" }}
      />
      <section className="k-card">
        <EntryPage
          options={options}
          initial={initial}
          back={original ? `/transactions/${copy}` : "/transactions"}
        />
      </section>
    </div>
  );
}
