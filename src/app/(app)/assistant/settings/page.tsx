import type { Metadata } from "next";
import { Empty, PageHead } from "@/components/kit/page";
import { AssistantSettingsForm } from "@/features/assistant/assistant-settings-form";
import { assistantEnabled } from "@/lib/assistant/config";
import { publicAssistantSettings } from "@/lib/assistant/provider-config";
import { getProviderSettings } from "@/lib/assistant/store";
import { openPage } from "@/lib/page-context";
import { getOwnerKey } from "@/lib/user-data/owner-key";

export const metadata: Metadata = { title: "Assistant settings" };

export default async function AssistantSettingsPage() {
  const { user } = await openPage();
  return (
    <div className="k-page k-narrow">
      <PageHead
        title="Assistant settings"
        lede="Questions, and the data needed to answer them, go to the provider you choose here."
        back={{ href: "/assistant", label: "Assistant" }}
      />
      <section className="k-card">
        {assistantEnabled() ? (
          <AssistantSettingsForm
            initial={publicAssistantSettings(
              getProviderSettings(getOwnerKey(user.id)),
            )}
          />
        ) : (
          <Empty icon="sparkle" title="The assistant is turned off">
            Whoever runs this app can turn it on with AI_ASSISTANT_ENABLED=true.
          </Empty>
        )}
      </section>
    </div>
  );
}
