import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead } from "@/components/kit/page";
import { AssistantChat } from "@/features/assistant/assistant-chat";
import { assistantEnabled } from "@/lib/assistant/config";
import { publicAssistantSettings } from "@/lib/assistant/provider-config";
import { getProviderSettings, listConversations } from "@/lib/assistant/store";
import { openPage } from "@/lib/page-context";
import { getOwnerKey } from "@/lib/user-data/owner-key";

export const metadata: Metadata = { title: "Assistant" };

export default async function AssistantPage() {
  const { user } = await openPage();
  if (!assistantEnabled())
    return (
      <div className="k-page k-narrow">
        <PageHead title="Assistant" />
        <section className="k-card">
          <Empty icon="sparkle" title="The assistant is turned off">
            Whoever runs this app can turn it on with AI_ASSISTANT_ENABLED=true.
          </Empty>
        </section>
      </div>
    );
  const ownerKey = getOwnerKey(user.id);
  const settings = publicAssistantSettings(getProviderSettings(ownerKey));
  if (!settings.configured)
    return (
      <div className="k-page k-narrow">
        <PageHead title="Assistant" />
        <section className="k-card">
          <Empty
            icon="sparkle"
            title="Ask questions about your money"
            action={
              <Link className="k-btn k-btn--primary" href="/assistant/settings">
                Connect an AI provider
              </Link>
            }
          >
            You need an API key from OpenRouter. What you ask, and the data
            needed to answer it, is sent to that provider.
          </Empty>
        </section>
      </div>
    );
  return (
    <div className="k-page">
      <PageHead title="Assistant">
        <Link className="k-btn" href="/assistant/settings">
          Assistant settings
        </Link>
      </PageHead>
      <AssistantChat
        initialSettings={settings}
        initialConversations={listConversations(
          ownerKey,
          settings.historyRetentionDays,
        )}
      />
    </div>
  );
}
