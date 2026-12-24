import type { Metadata } from "next";
import { Notice, PageHead } from "@/components/kit/page";
import { Icon } from "@/components/ui/icon";
import { backendPublicUrl, openPage } from "@/lib/page-context";

export const metadata: Metadata = { title: "Account and security" };

const LINKS = [
  ["/profile/change-password", "lock", "Password", "Change your password"],
  ["/mfa/index", "shield", "Two-factor", "Ask for a code when signing in"],
  ["/profile/oauth", "key", "Access tokens", "See and revoke connected apps"],
  ["/profile/change-email", "user", "Email address", "Used to sign in"],
  [
    "/preferences",
    "bell",
    "Notifications",
    "Which messages Firefly III sends, and where",
  ],
] as const;

export default async function SecurityPage() {
  await openPage();
  const backend = backendPublicUrl();
  return (
    <div className="k-page k-narrow">
      <PageHead
        title="Account and security"
        lede="These live in Firefly III itself, so they open there."
        back={{ href: "/settings", label: "Settings" }}
      />
      {backend ? (
        <section className="k-card k-card--flush">
          <ul className="k-list">
            {LINKS.map(([path, icon, label, text]) => (
              <li className="k-item" key={path}>
                <span className="k-ico" aria-hidden="true">
                  <Icon name={icon} size={19} />
                </span>
                <div className="k-item__main">
                  <a
                    className="k-item__title"
                    href={`${backend}${path}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {label}
                  </a>
                  <div className="k-item__sub">
                    <span>{text}</span>
                  </div>
                </div>
                <span className="k-item__end k-muted" aria-hidden="true">
                  <Icon name="arrowUR" size={17} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <Notice>
          Open your Firefly III address and go to your profile there.
        </Notice>
      )}
    </div>
  );
}
