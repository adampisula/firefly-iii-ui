import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CardHead, PageHead } from "@/components/kit/page";
import { Icon } from "@/components/ui/icon";
import { DeleteWebhook, SendWebhook } from "@/features/settings/forms";
import {
  getWebhook,
  listAttempts,
  listMessages,
} from "@/features/webhooks/service";
import { openPage, settle } from "@/lib/page-context";

export const metadata: Metadata = { title: "Webhook" };

const when = (stamp: string | null) =>
  stamp ? stamp.slice(0, 16).replace("T", " ") : "";

export default async function WebhookPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const { client } = await openPage();
  const webhook = await settle(getWebhook(client, id), null);
  if (!webhook) notFound();
  const messages = (await settle(listMessages(client, id), [])).slice(0, 20);
  const attempts = await Promise.all(
    messages.map((message) => settle(listAttempts(client, id, message.id), [])),
  );
  return (
    <div className="k-page k-narrow">
      <PageHead
        title={webhook.title}
        back={{ href: "/webhooks", label: "Webhooks" }}
      >
        <SendWebhook id={webhook.id} />
        <DeleteWebhook id={webhook.id} title={webhook.title} />
      </PageHead>
      <section className="k-card">
        <dl className="k-facts">
          <div>
            <dt>Sends to</dt>
            <dd>{webhook.url}</dd>
          </div>
          <div>
            <dt>When</dt>
            <dd>
              {webhook.triggers
                .map((name) => name.toLowerCase().replaceAll("_", " "))
                .join(", ")}
            </dd>
          </div>
        </dl>
        <details className="k-details">
          <summary>
            Show signing secret
            <Icon name="down" size={16} />
          </summary>
          <p className="k-pre">{webhook.secret}</p>
        </details>
      </section>
      <section className="k-card">
        <CardHead title="Latest messages" />
        {messages.length === 0 ? (
          <p className="k-hint">Nothing was sent yet.</p>
        ) : (
          <dl className="k-facts">
            {messages.map((message, index) => {
              const failed = attempts[index]?.at(-1);
              return (
                <div key={message.id}>
                  <dt>{when(message.created)}</dt>
                  <dd>
                    {message.sent
                      ? "Delivered"
                      : failed
                        ? `Failed${failed.statusCode ? ` (${failed.statusCode})` : ""}`
                        : "Waiting"}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
      </section>
    </div>
  );
}
