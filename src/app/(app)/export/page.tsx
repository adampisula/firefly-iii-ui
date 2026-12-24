import type { Metadata } from "next";
import { CardHead, PageHead } from "@/components/kit/page";
import { Icon } from "@/components/ui/icon";
import { openPage } from "@/lib/page-context";

export const metadata: Metadata = { title: "Export and import" };

const FILES = [
  ["transactions", "Transactions"],
  ["accounts", "Accounts"],
  ["budgets", "Budgets"],
  ["subscriptions", "Subscriptions"],
  ["categories", "Categories"],
  ["piggy-banks", "Savings goals"],
  ["recurring", "Recurring transactions"],
  ["rules", "Rules"],
  ["tags", "Tags"],
] as const;

export default async function ExportPage() {
  await openPage();
  return (
    <div className="k-page k-narrow">
      <PageHead
        title="Export and import"
        back={{ href: "/settings", label: "Settings" }}
      />
      <section className="k-card k-card--flush">
        <div className="k-card__head k-card__head--pad">
          <div>
            <h2>Download as CSV</h2>
            <p>Opens in any spreadsheet.</p>
          </div>
        </div>
        <ul className="k-list">
          {FILES.map(([resource, label]) => (
            <li className="k-item" key={resource}>
              <div className="k-item__main">
                <a className="k-item__title" href={`/api/export/${resource}`}>
                  {label}
                </a>
              </div>
              <span className="k-item__end k-muted" aria-hidden="true">
                <Icon name="download" size={18} />
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="k-card">
        <CardHead title="Import bank statements" />
        <p>
          Firefly III has a separate program for this, the Data Importer. It
          reads CSV and CAMT files and can connect to many banks. What it
          imports shows up here right away.
        </p>
        <a
          className="k-btn"
          href="https://docs.firefly-iii.org/how-to/data-importer/about/"
          target="_blank"
          rel="noreferrer"
        >
          How to set it up
          <Icon name="arrowUR" size={16} />
        </a>
        <p className="k-hint k-above-gap">
          CSV files are not a full backup. For that, back up the Firefly III
          database and its upload folder.
        </p>
      </section>
    </div>
  );
}
