import type { Metadata } from "next";
import Link from "next/link";
import { SettingsAppearance } from "@/components/appearance/settings-appearance";
import { CardHead, PageHead } from "@/components/kit/page";
import { Icon } from "@/components/ui/icon";
import { Disconnect } from "@/features/settings/forms";
import { SETTINGS_NAV } from "@/lib/nav";
import { backendPublicUrl, openPage } from "@/lib/page-context";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { user } = await openPage();
  const backend = backendPublicUrl();
  return (
    <div className="k-page k-narrow">
      <PageHead title="Settings" />
      <section className="k-card">
        <div className="k-actions">
          <span className="k-ico" aria-hidden="true">
            <Icon name="user" size={19} />
          </span>
          <div className="k-item__main">
            <strong>{user.email}</strong>
            {backend ? (
              <div className="k-item__sub">
                <a href={backend} rel="noreferrer">
                  {backend.replace(/^https?:\/\//, "")}
                </a>
              </div>
            ) : null}
          </div>
          <Disconnect />
        </div>
      </section>
      {SETTINGS_NAV.map((group) => (
        <section className="k-card k-card--flush" key={group.id}>
          <div className="k-card__head k-card__head--pad">
            <h2>{group.label}</h2>
          </div>
          <ul className="k-list">
            {group.links.map((link) => (
              <li className="k-item" key={link.id}>
                <span className="k-ico" aria-hidden="true">
                  <Icon name={link.icon} size={19} />
                </span>
                <div className="k-item__main">
                  <Link className="k-item__title" href={link.href}>
                    {link.label}
                  </Link>
                  <div className="k-item__sub">
                    <span>{link.description}</span>
                  </div>
                </div>
                <span className="k-item__end k-muted" aria-hidden="true">
                  <Icon name="chevR" size={18} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <section className="k-card" id="appearance">
        <CardHead
          title="Appearance"
          note="Follows you to every browser you connect from."
        />
        <SettingsAppearance />
      </section>
    </div>
  );
}
