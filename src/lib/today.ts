import { cookies } from "next/headers";

export const TIME_ZONE_COOKIE = "ff_tz";

/** Today's date where the user is; the browser reports its time zone. */
export async function getToday(): Promise<string> {
  const raw = (await cookies()).get(TIME_ZONE_COOKIE)?.value;
  let timeZone: string | undefined;
  try {
    timeZone = raw ? decodeURIComponent(raw) : undefined;
    return new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat("en-CA").format(new Date());
  }
}
