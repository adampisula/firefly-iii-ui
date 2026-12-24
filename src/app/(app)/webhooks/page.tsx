import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead } from "@/components/kit/page";
import { SheetButton } from "@/components/kit/sheet-button";
import { Icon } from "@/components/ui/icon";
import { WebhookForm } from "@/features/settings/forms";
import { listWebhooks } from "@/features/webhooks/service";
import { ApiClientError } from "@/lib/api/client";
import { openPage } from "@/lib/page-context";

export const metadata: Metadata = { title: "Webhooks" };

export default async function WebhooksPage() {
  const { client } = await openPage();
  const webhooks = await listWebhooks(client).catch((error: unknown) => {
    if (error instanceof ApiClientError && error.status === 404) return null;
    throw error;
  });
  const add = (
    <SheetButton label="Add webhook">
      <WebhookForm />
    </SheetButton>
  );
  return (
    <div className="k-page k-narrow">
      <PageHead
        title="Webhooks"
        lede="Firefly III calls an address of yours when something changes."
        back={{ href: "/settings", label: "Settings" }}
      >
        {webhooks ? add : null}
      </PageHead>
      <section className="k-card k-card--flush">
        {!webhooks ? (
          <Empty icon="wifi" title="Webhooks are turned off">
            Set ALLOW_WEBHOOKS=true for your Firefly III server to use them.
          </Empty>
        ) : webhooks.length === 0 ? (
          <Empty icon="wifi" title="No webhooks yet" action={add} />
        ) : (
          <ul className="k-list">
            {webhooks.map((webhook) => (
              <li className="k-item" key={webhook.id}>
                <span className="k-ico" aria-hidden="true">
                  <Icon name="wifi" size={19} />
                </span>
                <div className="k-item__main">
                  <Link
                    className="k-item__title"
                    href={`/webhooks/${webhook.id}`}
                  >
                    {webhook.title}
                  </Link>
                  <div className="k-item__sub">
                    <span>{webhook.url}</span>
                  </div>
                </div>
                {webhook.active ? null : (
                  <span className="k-item__end k-badge">Off</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
