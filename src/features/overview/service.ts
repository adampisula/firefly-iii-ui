import { listAccounts, type AccountRecord } from "../accounts/service.ts";
import {
  getPrimaryCurrency,
  loadMonths,
  type MonthTotals,
  type PrimaryCurrency,
} from "../analysis/months.ts";
import {
  getInsight,
  type ApiClient,
  type ChartPoint,
} from "../analysis/service.ts";
import { loadBudgetMonth, type BudgetLine } from "../budgets/month.ts";
import {
  listPiggyBanks,
  type PiggyBankRecord,
} from "../piggy-banks/service.ts";
import { listPreferences, preferenceValue } from "../preferences/service.ts";
import { billsInPeriod, type BillDue } from "../subscriptions/month.ts";
import { listBills } from "../subscriptions/service.ts";
import type { FeedItem } from "../transactions/feed.ts";
import { loadFeed, NO_FILTERS } from "../transactions/query.ts";
import { monthsEnding, type Period } from "../../lib/period.ts";

export interface OverviewData {
  primary: PrimaryCurrency;
  months: MonthTotals[];
  accounts: AccountRecord[];
  recent: FeedItem[];
  uncategorised: number;
  budgets: BudgetLine[];
  bills: BillDue[];
  goals: PiggyBankRecord[];
  categories: ChartPoint[];
  /** Sections that could not be read, named for the reader. */
  missing: string[];
}

export async function loadOverview(
  client: ApiClient,
  period: Period,
  today: string,
): Promise<OverviewData> {
  const missing: string[] = [];
  const part = async <T>(
    name: string,
    read: Promise<T>,
    fallback: T,
  ): Promise<T> => {
    try {
      return await read;
    } catch {
      missing.push(name);
      return fallback;
    }
  };
  // Without these two there is nothing to show: let the error page handle it.
  const [primary, months] = await Promise.all([
    getPrimaryCurrency(client),
    loadMonths(client, monthsEnding(period, 12, today), today),
  ]);
  const [
    accounts,
    preferences,
    recent,
    uncategorised,
    budgets,
    bills,
    goals,
    categories,
  ] = await Promise.all([
    part("accounts", listAccounts(client, { limit: 200, active: true }), null),
    listPreferences(client).catch(() => []),
    part(
      "transactions",
      loadFeed(client, NO_FILTERS, period, 1, 8).then((feed) => feed.items),
      [],
    ),
    loadFeed(client, { ...NO_FILTERS, category: "none" }, period, 1, 1)
      .then((feed) => feed.total)
      .catch(() => 0),
    part("budgets", loadBudgetMonth(client, period), []),
    part(
      "subscriptions",
      listBills(client, false, period).then((list) =>
        billsInPeriod(list, period, today),
      ),
      [],
    ),
    part("savings goals", listPiggyBanks(client), []),
    part(
      "categories",
      getInsight(client, "insight.expense.category", period.start, period.end),
      [],
    ),
  ]);
  const chosen = preferenceValue(preferences, "frontpageAccounts");
  const ids = Array.isArray(chosen) ? chosen.map(String) : [];
  const own = (accounts?.accounts ?? []).filter(
    (account) => account.type === "asset" || account.type === "liability",
  );
  const picked = own.filter((account) => ids.includes(account.id));
  const shown = picked.length > 0 ? picked : own;
  return {
    primary,
    months,
    accounts: [
      ...shown.filter((account) => account.type === "asset"),
      ...shown.filter((account) => account.type !== "asset"),
    ],
    recent,
    uncategorised,
    budgets,
    bills,
    goals,
    categories,
    missing,
  };
}
