import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead } from "@/components/kit/page";
import { SheetButton } from "@/components/kit/sheet-button";
import { Icon } from "@/components/ui/icon";
import {
  listAttachments,
  type AttachmentRecord,
} from "@/features/attachments/service";
import { AttachmentForm, DeleteAttachment } from "@/features/settings/forms";
import { friendlyDay } from "@/lib/period";
import { openPage } from "@/lib/page-context";

export const metadata: Metadata = { title: "Attachments" };

const PLACES: Record<string, [string, string]> = {
  TransactionJournal: ["/transactions/journal", "transaction"],
  Account: ["/accounts", "account"],
  Bill: ["/subscriptions", "subscription"],
  Budget: ["/budgets", "budget"],
  Category: ["/categories", "category"],
  PiggyBank: ["/piggy-banks", "savings goal"],
  Recurrence: ["/recurrences", "recurring transaction"],
};

function size(bytes: number): string {
  return bytes >= 1_000_000
    ? `${(bytes / 1_000_000).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1000))} kB`;
}

function place(file: AttachmentRecord) {
  const found = PLACES[file.attachableType];
  return found
    ? { href: `${found[0]}/${file.attachableId}`, label: found[1] }
    : null;
}

export default async function AttachmentsPage() {
  const { client, today } = await openPage();
  const files = (await listAttachments(client)).sort((left, right) =>
    (right.createdAt ?? "").localeCompare(left.createdAt ?? ""),
  );
  return (
    <div className="k-page k-narrow">
      <PageHead
        title="Attachments"
        lede="Receipts and other files. Add one on a transaction's page."
        back={{ href: "/settings", label: "Settings" }}
      />
      <section className="k-card k-card--flush">
        {files.length === 0 ? (
          <Empty icon="scroll" title="No files yet" />
        ) : (
          <ul className="k-list">
            {files.map((file) => {
              const owner = place(file);
              const title = file.title || file.filename;
              return (
                <li className="k-item" key={file.id}>
                  <span className="k-ico" aria-hidden="true">
                    <Icon name="scroll" size={19} />
                  </span>
                  <div className="k-item__main">
                    <a
                      className="k-item__title"
                      href={`/api/attachments/${file.id}/download`}
                    >
                      {title}
                    </a>
                    <div className="k-item__sub">
                      <span>
                        {[
                          size(file.size),
                          file.createdAt
                            ? friendlyDay(file.createdAt.slice(0, 10), today)
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                      {owner ? (
                        <Link href={owner.href}>Open {owner.label}</Link>
                      ) : null}
                    </div>
                  </div>
                  <div className="k-item__end k-actions">
                    <SheetButton
                      label="Edit"
                      title={`Edit ${title}`}
                      icon="edit"
                      className="k-btn k-btn--ghost k-btn--sm"
                    >
                      <AttachmentForm
                        file={{ id: file.id, title, notes: file.notes }}
                      />
                    </SheetButton>
                    <DeleteAttachment id={file.id} title={title} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
