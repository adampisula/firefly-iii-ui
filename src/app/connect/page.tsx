import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import {
  ConnectForm,
  DisconnectButton,
} from "@/features/onboarding/connect-form";
import { getSessionApiContext } from "@/lib/auth/api-context";
import { getCurrentAuth } from "@/lib/auth/service";
import { backendPublicUrl } from "@/lib/page-context";
import { Notice } from "@/components/kit/page";

export const metadata: Metadata = { title: "Connect" };
export const dynamic = "force-dynamic";

export default async function ConnectPage() {
  const auth = await getCurrentAuth().catch(() => null);
  const context = auth?.session
    ? await getSessionApiContext().catch(() => null)
    : null;
  if (context?.compatibility.status === "verified") redirect("/");
  const version = context?.compatibility.backendVersion;

  return (
    <main className="k-connect">
      <section className="k-card">
        <span className="k-connect__mark" aria-hidden="true">
          <Icon name="verdelo" size={26} />
        </span>
        <h1>Connect to Firefly III</h1>
        {auth?.session ? (
          <div className="k-form">
            <Notice tone="bad">
              {version
                ? `Your server runs Firefly III ${version}. This app works with version 6.7.9 only.`
                : "Your Firefly III server is not answering. Check that it is running, then try again."}
            </Notice>
            <div className="k-actions">
              {/* A plain link: a full reload repeats the check. */}
              {}
              <a className="k-btn k-btn--primary" href="/connect">
                Try again
              </a>
              <DisconnectButton />
            </div>
          </div>
        ) : (
          <ConnectForm backendPublicUrl={backendPublicUrl()} />
        )}
      </section>
    </main>
  );
}
