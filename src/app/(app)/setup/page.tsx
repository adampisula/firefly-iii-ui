import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHead } from "@/components/kit/page";
import { SetupForm } from "@/features/onboarding/setup-form";
import { loadOnboardingState } from "@/features/onboarding/service";
import { openPage } from "@/lib/page-context";

export const metadata: Metadata = { title: "Set up" };

export default async function SetupPage() {
  const { client } = await openPage();
  const state = await loadOnboardingState(client);
  if (state.configured) redirect("/");
  return (
    <div className="k-page k-narrow">
      <PageHead
        title="Set up your accounts"
        lede="Start with these three. You can rename, add and remove accounts whenever you like."
      />
      <section className="k-card">
        <SetupForm currencies={state.currencies} />
      </section>
    </div>
  );
}
