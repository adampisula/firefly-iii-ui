import type { Metadata } from "next";
import { CardHead, Notice, PageHead } from "@/components/kit/page";
import { SheetButton } from "@/components/kit/sheet-button";
import { DestroyForm, PurgeForm } from "@/features/settings/forms";
import { openPage } from "@/lib/page-context";

export const metadata: Metadata = { title: "Delete data" };

export default async function MaintenancePage() {
  await openPage();
  return (
    <div className="k-page k-narrow">
      <PageHead
        title="Delete data"
        back={{ href: "/settings", label: "Settings" }}
      />
      <Notice tone="warn">
        Neither of these can be undone. <a href="/export">Export first</a> if
        you may want something back.
      </Notice>
      <section className="k-card">
        <CardHead
          title="Delete everything of one kind"
          note="All budgets, all tags, all rules and so on. Transactions stay."
        />
        <SheetButton
          label="Choose what to delete"
          icon="trash"
          className="k-btn k-btn--danger"
        >
          <DestroyForm />
        </SheetButton>
      </section>
      <section className="k-card">
        <CardHead
          title="Clear out deleted items"
          note="Firefly III keeps what you delete in its database. This removes it for good."
        />
        <SheetButton
          label="Clear out"
          title="Clear out deleted items"
          icon="trash"
          className="k-btn k-btn--danger"
        >
          <PurgeForm />
        </SheetButton>
      </section>
    </div>
  );
}
