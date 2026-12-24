import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { listAccounts } from "@/features/accounts/service";
import { OverviewDashboard } from "@/features/overview/overview-dashboard";
import { loadOverview } from "@/features/overview/service";
import { openPage, type SearchParams } from "@/lib/page-context";
import { asMonth, resolvePeriod } from "@/lib/period";

export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { client, today } = await openPage();
  const period = asMonth(
    resolvePeriod((await searchParams).period, today),
    today,
  );
  const [data, assets] = await Promise.all([
    loadOverview(client, period, today),
    listAccounts(client, { type: "asset", limit: 1 }),
  ]);
  if (assets.accounts.length === 0) redirect("/setup");
  return <OverviewDashboard data={data} period={period} today={today} />;
}
