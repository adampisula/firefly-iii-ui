import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead } from "@/components/kit/page";
import { SheetButton } from "@/components/kit/sheet-button";
import { DeleteGroup, GroupForm } from "@/features/classification/forms";
import { listObjectGroups } from "@/features/classification/service";
import { listPiggyBanks } from "@/features/piggy-banks/service";
import { listBills } from "@/features/subscriptions/service";
import { openPage } from "@/lib/page-context";

export const metadata: Metadata = { title: "Groups" };

export default async function GroupsPage() {
  const { client } = await openPage();
  const [groups, bills, goals] = await Promise.all([
    listObjectGroups(client),
    listBills(client),
    listPiggyBanks(client),
  ]);
  return (
    <div className="k-page k-narrow">
      <PageHead
        title="Groups"
        lede="Keep related subscriptions or savings goals together. Make a new group by typing its name in the subscription or goal."
        back={{ href: "/settings", label: "Settings" }}
      />
      {groups.length === 0 ? (
        <section className="k-card">
          <Empty icon="panel" title="No groups yet" />
        </section>
      ) : (
        groups.map((group) => {
          const members = [
            ...bills
              .filter((bill) => bill.objectGroupTitle === group.title)
              .map((bill) => ({
                href: `/subscriptions/${bill.id}`,
                name: bill.name,
              })),
            ...goals
              .filter((goal) => goal.objectGroupTitle === group.title)
              .map((goal) => ({
                href: `/piggy-banks/${goal.id}`,
                name: goal.name,
              })),
          ];
          return (
            <section className="k-card" key={group.id}>
              <div className="k-card__head">
                <h2>{group.title}</h2>
                <div className="k-actions">
                  <SheetButton
                    label="Rename"
                    title={`Rename ${group.title}`}
                    icon="edit"
                    className="k-btn k-btn--sm"
                  >
                    <GroupForm id={group.id} title={group.title} />
                  </SheetButton>
                  <DeleteGroup id={group.id} title={group.title} />
                </div>
              </div>
              {members.length === 0 ? (
                <p className="k-hint">Empty.</p>
              ) : (
                <ul className="k-list k-chips">
                  {members.map((member) => (
                    <li key={member.href}>
                      <Link className="k-chip" href={member.href}>
                        {member.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}
