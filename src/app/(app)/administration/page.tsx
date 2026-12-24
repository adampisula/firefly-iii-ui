import type { Metadata } from "next";
import { CardHead, PageHead } from "@/components/kit/page";
import { listAdministrations } from "@/features/administrations/service";
import { currencyChoices } from "@/features/currencies/choices";
import { AdministrationForm } from "@/features/settings/forms";
import { openPage } from "@/lib/page-context";

export const metadata: Metadata = { title: "Administration" };

export default async function AdministrationPage() {
  const { client } = await openPage();
  const [administrations, currencies] = await Promise.all([
    listAdministrations(client),
    currencyChoices(client),
  ]);
  return (
    <div className="k-page k-narrow">
      <PageHead
        title="Administration"
        lede="An administration is one set of books: its accounts, transactions and budgets."
        back={{ href: "/settings", label: "Settings" }}
      />
      {administrations.map((administration) => (
        <section className="k-card" key={administration.id}>
          <CardHead title={administration.title} />
          <AdministrationForm
            administration={administration}
            currencies={currencies}
          />
          {administration.members.length > 1 ? (
            <dl className="k-facts k-facts--after">
              {administration.members.map((member) => (
                <div key={member.id}>
                  <dt>{member.email}</dt>
                  <dd>{member.role}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </section>
      ))}
    </div>
  );
}
