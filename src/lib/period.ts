/**
 * The period a page looks at. Lives in the URL as `?period=`:
 *   2026-12  one month (the default is the current month)
 *   2026     one calendar year
 *   30d      the last 30 days
 *   all      everything
 */
export type PeriodKind = "month" | "year" | "rolling" | "all";

export interface Period {
  key: string;
  kind: PeriodKind;
  start: string;
  end: string;
  label: string;
  /** Contains today, so totals are still moving. */
  current: boolean;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return isoDate(date);
}

export function daysBetween(start: string, end: string): number {
  return Math.round(
    (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) /
      86_400_000,
  );
}

function month(year: number, index: number, today: string): Period {
  const start = isoDate(new Date(Date.UTC(year, index, 1)));
  const end = isoDate(new Date(Date.UTC(year, index + 1, 0)));
  const first = new Date(`${start}T00:00:00Z`);
  return {
    key: start.slice(0, 7),
    kind: "month",
    start,
    end,
    label: `${MONTHS[first.getUTCMonth()]} ${first.getUTCFullYear()}`,
    current: start <= today && today <= end,
  };
}

export function resolvePeriod(
  value: string | string[] | undefined,
  today: string,
): Period {
  const key = Array.isArray(value) ? value[0] : value;
  const [year, monthNumber] = today.split("-").map(Number);
  const monthMatch = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(key ?? "");
  if (monthMatch) {
    return month(Number(monthMatch[1]), Number(monthMatch[2]) - 1, today);
  }
  if (key && /^(19|20|21)\d{2}$/.test(key)) {
    return {
      key,
      kind: "year",
      start: `${key}-01-01`,
      end: `${key}-12-31`,
      label: key,
      current: today.startsWith(key),
    };
  }
  if (key === "30d") {
    return {
      key,
      kind: "rolling",
      start: addDays(today, -29),
      end: today,
      label: "Last 30 days",
      current: true,
    };
  }
  if (key === "all") {
    return {
      key,
      kind: "all",
      start: "1990-01-01",
      end: addDays(today, 366),
      label: "All time",
      current: true,
    };
  }
  return month(year, monthNumber - 1, today);
}

/** The neighbouring period, or null when stepping makes no sense. */
export function shiftPeriod(
  period: Period,
  step: number,
  today: string,
): Period | null {
  if (period.kind === "month") {
    const [year, index] = period.key.split("-").map(Number);
    return month(year, index - 1 + step, today);
  }
  if (period.kind === "year") {
    return resolvePeriod(String(Number(period.key) + step), today);
  }
  return null;
}

/** Budgets and bills are monthly: fall back to a month for other periods. */
export function asMonth(period: Period, today: string): Period {
  if (period.kind === "month") return period;
  const anchor = period.current ? today : period.end;
  return resolvePeriod(anchor.slice(0, 7), today);
}

/** Months from oldest to newest, ending with the given month. */
export function monthsEnding(
  period: Period,
  count: number,
  today: string,
): Period[] {
  const last = asMonth(period, today);
  return Array.from(
    { length: count },
    (_, index) => shiftPeriod(last, index - count + 1, today) as Period,
  );
}

export function shortMonth(value: string): string {
  return MONTHS[Number(value.slice(5, 7)) - 1]?.slice(0, 3) ?? value;
}

/** "Today", "Yesterday", "Mon 14 Dec", with the year only when it differs. */
export function friendlyDay(value: string, today: string): string {
  const day = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return "No date";
  if (day === today) return "Today";
  if (day === addDays(today, -1)) return "Yesterday";
  if (day === addDays(today, 1)) return "Tomorrow";
  const date = new Date(`${day}T00:00:00Z`);
  const weekday = date.toLocaleDateString("en-GB", {
    weekday: "short",
    timeZone: "UTC",
  });
  const year =
    day.slice(0, 4) === today.slice(0, 4) ? "" : ` ${day.slice(0, 4)}`;
  return `${weekday} ${date.getUTCDate()} ${shortMonth(day)}${year}`;
}

/** "in 3 days", "today", "2 days ago". */
export function relativeDays(value: string, today: string): string {
  const days = daysBetween(today, value.slice(0, 10));
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  if (days > 0) return `in ${days} days`;
  return `${-days} days ago`;
}

/** "20 December 2026". */
export function longDay(value: string): string {
  const day = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return "No date";
  return `${Number(day.slice(8))} ${MONTHS[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`;
}
