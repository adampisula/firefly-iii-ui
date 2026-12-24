import type { Metadata } from "next";
import { Empty, PageHead } from "@/components/kit/page";
import { listAccounts } from "@/features/accounts/service";
import {
  listPreferences,
  preferenceValue,
} from "@/features/preferences/service";
import { OverviewAccounts } from "@/features/settings/forms";
import { openPage } from "@/lib/page-context";

export const metadata: Metadata = { title: "Accounts on the overview" };

export default async function PreferencesPage() {
  const { client } = await openPage();
  const [{ accounts }, preferences] = await Promise.all([
    listAccounts(client, { type: "asset" }),
    listPreferences(client),
  ]);
  const saved = preferenceValue(preferences, "frontpageAccounts");
  const active = accounts.filter((account) => account.active);
  const chosen = Array.isArray(saved) ? saved.map(String) : [];
  return (
    <div className="k-page k-narrow">
      <PageHead
        title="Accounts on the overview"
        lede="Firefly III uses the same choice on its own home page."
        back={{ href: "/settings", label: "Settings" }}
      />
      <section className="k-card">
        {active.length === 0 ? (
          <Empty icon="wallet" title="No accounts yet" />
        ) : (
          <OverviewAccounts
            accounts={active}
            chosen={
              chosen.length > 0 ? chosen : active.map((account) => account.id)
            }
          />
        )}
      </section>
    </div>
  );
}
