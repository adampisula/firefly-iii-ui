import { redirect } from "next/navigation";
import { getSessionApiContext } from "./auth/api-context";
import type { createApiClient } from "./api/client";
import { getServerEnvironment } from "./server-env";
import { getToday } from "./today";

export interface PageContext {
  client: ReturnType<typeof createApiClient>;
  user: { id: string; email: string; role: string | null };
  today: string;
}

/** What every page needs. Without a verified connection: the connect screen. */
export async function openPage(): Promise<PageContext> {
  const context = await getSessionApiContext().catch(() => null);
  if (!context || context.compatibility.status !== "verified")
    redirect("/connect");
  return {
    client: context.client,
    user: context.auth.session.user,
    today: await getToday(),
  };
}

export function backendPublicUrl(): string | null {
  try {
    return getServerEnvironment()
      .backendPublicUrl.toString()
      .replace(/\/$/, "");
  } catch {
    return null;
  }
}

export type SearchParams = Promise<
  Record<string, string | string[] | undefined>
>;

export function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** For optional page sections: a failed read hides one card, not the page. */
export async function settle<T>(read: Promise<T>, fallback: T): Promise<T> {
  try {
    return await read;
  } catch {
    return fallback;
  }
}
