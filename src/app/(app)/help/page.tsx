import type { Metadata } from "next";
import { CardHead, PageHead } from "@/components/kit/page";
import { SHORTCUTS } from "@/lib/shortcuts";
import { backendPublicUrl, openPage } from "@/lib/page-context";
import packageMetadata from "../../../../package.json" with { type: "json" };

export const metadata: Metadata = { title: "Help" };

export default async function HelpPage() {
  await openPage();
  const backend = backendPublicUrl();
  return (
    <div className="k-page k-narrow">
      <PageHead title="Help" back={{ href: "/settings", label: "Settings" }} />
      <section className="k-card">
        <CardHead title="Keyboard shortcuts" />
        <dl className="k-facts">
          {SHORTCUTS.map(([keys, action]) => (
            <div key={action}>
              <dt>{action}</dt>
              <dd>
                <kbd className="k-kbd">{keys}</kbd>
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="k-card">
        <CardHead title="Good to know" />
        <dl className="k-stack">
          <div>
            <dt>
              <strong>Recurring transactions do not appear</strong>
            </dt>
            <dd className="k-muted">
              Firefly III creates them in a daily job that its server has to
              run. If none ever appear, that job is probably not set up.{" "}
              <a
                href="https://docs.firefly-iii.org/how-to/firefly-iii/advanced/cron/"
                target="_blank"
                rel="noreferrer"
              >
                How to set it up
              </a>
            </dd>
          </div>
          <div>
            <dt>
              <strong>An account balance looks wrong</strong>
            </dt>
            <dd className="k-muted">
              Open the account and choose “Check statement”. It shows which
              transactions do not match your bank.
            </dd>
          </div>
          <div>
            <dt>
              <strong>Something is missing here</strong>
            </dt>
            <dd className="k-muted">
              {backend ? (
                <a href={backend} target="_blank" rel="noreferrer">
                  Open Firefly III itself
                </a>
              ) : (
                "Open Firefly III itself"
              )}
              . Both show the same data.
            </dd>
          </div>
        </dl>
      </section>
      <section className="k-card">
        <CardHead title="Versions" />
        <dl className="k-facts">
          <div>
            <dt>This app</dt>
            <dd>{packageMetadata.version}</dd>
          </div>
          <div>
            <dt>Firefly III</dt>
            <dd>6.7.9</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
