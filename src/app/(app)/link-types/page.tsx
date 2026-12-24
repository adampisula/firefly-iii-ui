import type { Metadata } from "next";
import { Empty, PageHead } from "@/components/kit/page";
import { SheetButton } from "@/components/kit/sheet-button";
import { DeleteLinkType, LinkTypeForm } from "@/features/settings/forms";
import { listLinkTypes } from "@/features/transaction-actions/service";
import { openPage } from "@/lib/page-context";

export const metadata: Metadata = { title: "Transaction links" };

export default async function LinkTypesPage() {
  const { client } = await openPage();
  const types = await listLinkTypes(client);
  const add = (
    <SheetButton label="Add link type">
      <LinkTypeForm />
    </SheetButton>
  );
  return (
    <div className="k-page k-narrow">
      <PageHead
        title="Transaction links"
        lede="Ways two transactions can belong together. Link them on a transaction's own page."
        back={{ href: "/settings", label: "Settings" }}
      >
        {add}
      </PageHead>
      <section className="k-card k-card--flush">
        {types.length === 0 ? (
          <Empty icon="swap" title="No link types" action={add} />
        ) : (
          <ul className="k-list">
            {types.map((type) => (
              <li className="k-item" key={type.id}>
                <div className="k-item__main">
                  <span className="k-item__title">{type.name}</span>
                  <div className="k-item__sub">
                    <span>
                      A “{type.outward}” B, B “{type.inward}” A
                    </span>
                  </div>
                </div>
                {type.editable ? (
                  <div className="k-item__end k-actions">
                    <SheetButton
                      label="Edit"
                      title={`Edit ${type.name}`}
                      icon="edit"
                      className="k-btn k-btn--ghost k-btn--sm"
                    >
                      <LinkTypeForm linkType={type} />
                    </SheetButton>
                    <DeleteLinkType linkType={type} />
                  </div>
                ) : (
                  <span className="k-item__end k-muted k-small">Built in</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
