import type { Metadata } from "next";
import { Empty, PageHead } from "@/components/kit/page";
import { SheetButton } from "@/components/kit/sheet-button";
import { Icon } from "@/components/ui/icon";
import { listConfig, listUsers } from "@/features/administration-users/service";
import { ConfigForm, DeleteUser, UserForm } from "@/features/settings/forms";
import { ApiClientError } from "@/lib/api/client";
import { openPage, settle } from "@/lib/page-context";

export const metadata: Metadata = { title: "Users" };

const CONFIG_LABELS: Record<string, string> = {
  "configuration.is_demo_site": "Demo site",
  "configuration.permission_update_check": "Check for Firefly updates",
  "configuration.single_user_mode": "Only one user, nobody can register",
};

export default async function UsersPage() {
  const { client, user: me } = await openPage();
  const users = await listUsers(client).catch((error: unknown) => {
    if (
      error instanceof ApiClientError &&
      [401, 403, 404].includes(error.status ?? 0)
    )
      return null;
    throw error;
  });
  if (!users)
    return (
      <div className="k-page k-narrow">
        <PageHead
          title="Users"
          back={{ href: "/settings", label: "Settings" }}
        />
        <section className="k-card">
          <Empty icon="users" title="Only the owner can manage users">
            Ask whoever runs this Firefly III server.
          </Empty>
        </section>
      </div>
    );
  const config = (await settle(listConfig(client), [])).filter(
    (item) => item.key in CONFIG_LABELS,
  );
  return (
    <div className="k-page k-narrow">
      <PageHead
        title="Users"
        lede="Each user has their own accounts and transactions."
        back={{ href: "/settings", label: "Settings" }}
      >
        <SheetButton label="Add user">
          <UserForm />
        </SheetButton>
      </PageHead>
      <section className="k-card k-card--flush">
        <ul className="k-list">
          {users.map((user) => (
            <li className="k-item" key={user.id}>
              <span className="k-ico" aria-hidden="true">
                <Icon name="user" size={19} />
              </span>
              <div className="k-item__main">
                <span className="k-item__title">{user.email}</span>
                <div className="k-item__sub">
                  <span>
                    {[
                      user.role === "owner" ? "Owner" : "User",
                      user.id === me.id ? "you" : "",
                      user.blocked ? "cannot sign in" : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </div>
              </div>
              <div className="k-item__end k-actions">
                <SheetButton
                  label="Edit"
                  title={`Edit ${user.email}`}
                  icon="edit"
                  className="k-btn k-btn--ghost k-btn--sm"
                >
                  <UserForm user={user} />
                </SheetButton>
                {user.id === me.id ? null : <DeleteUser user={user} />}
              </div>
            </li>
          ))}
        </ul>
      </section>
      {config.length > 0 ? (
        <section className="k-card k-card--flush">
          <div className="k-card__head k-card__head--pad">
            <h2>This server</h2>
          </div>
          <ul className="k-list">
            {config.map((item) => (
              <li className="k-item" key={item.key}>
                <div className="k-item__main">
                  <span className="k-item__title">
                    {CONFIG_LABELS[item.key]}
                  </span>
                  <div className="k-item__sub">
                    <span>
                      {item.value === "true" || item.value === "1"
                        ? "Yes"
                        : item.value === "false" ||
                            item.value === "0" ||
                            item.value === "-1"
                          ? "No"
                          : item.value}
                    </span>
                  </div>
                </div>
                {item.value === "true" || item.value === "false" ? (
                  <div className="k-item__end">
                    <SheetButton
                      label="Change"
                      title={CONFIG_LABELS[item.key]}
                      icon={null}
                      className="k-btn k-btn--sm"
                    >
                      <ConfigForm
                        name={item.key}
                        value={item.value}
                        label={CONFIG_LABELS[item.key] ?? item.key}
                      />
                    </SheetButton>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
