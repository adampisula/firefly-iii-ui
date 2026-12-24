import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { assistantEnabled } from "@/lib/assistant/config";
import { getCurrentAuth } from "@/lib/auth/service";

export const dynamic = "force-dynamic";

export default async function ApplicationLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const { session } = await getCurrentAuth();
  if (!session) redirect("/connect");
  return (
    <AppShell
      user={{ email: session.user.email, role: session.user.role }}
      assistant={assistantEnabled()}
    >
      {children}
    </AppShell>
  );
}
