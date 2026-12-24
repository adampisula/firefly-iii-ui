import { notFound, redirect } from "next/navigation";
import { getTransactionJournalGroup } from "@/features/transactions/service";
import { openPage, settle } from "@/lib/page-context";

/** Keeps links to a single part working: opens the transaction it is in. */
export default async function JournalRedirectPage({
  params,
}: {
  params: Promise<{ journalId: string }>;
}) {
  const { journalId } = await params;
  if (!/^\d+$/.test(journalId)) notFound();
  const { client } = await openPage();
  const group = await settle(
    getTransactionJournalGroup(client, journalId),
    null,
  );
  if (!group?.journals.some((row) => row.journalId === journalId)) notFound();
  redirect(`/transactions/${group.id}`);
}
