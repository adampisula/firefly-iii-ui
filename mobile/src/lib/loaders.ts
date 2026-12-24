/** What each screen reads. Same functions and rules as the web app. */
import { listAccounts } from "../../../src/features/accounts/service.ts";
import {
  getPrimaryCurrency,
  loadMonths,
} from "../../../src/features/analysis/months.ts";
import { loadBudgetMonth } from "../../../src/features/budgets/month.ts";
import { loadEntryOptions } from "../../../src/features/entry/options.ts";
import { listPiggyBanks } from "../../../src/features/piggy-banks/service.ts";
import { billsInPeriod } from "../../../src/features/subscriptions/month.ts";
import { listBills } from "../../../src/features/subscriptions/service.ts";
import {
  loadFeed,
  NO_FILTERS,
} from "../../../src/features/transactions/query.ts";
import { resolvePeriod, type Period } from "../../../src/lib/period.ts";
import type { ApiClient } from "./api";
import { useRead } from "./query";
import { today } from "./today";

export async function loadToday(client: ApiClient, day: string) {
  const month = resolvePeriod(undefined, day);
  const [primary, budgets, recent, unsorted, bills, months, assets] =
    await Promise.all([
      getPrimaryCurrency(client),
      loadBudgetMonth(client, month),
      loadFeed(client, NO_FILTERS, month, 1, 6),
      loadFeed(client, { ...NO_FILTERS, category: "none" }, month, 1, 3),
      listBills(client, false, month),
      loadMonths(client, [month], day),
      listAccounts(client, { type: "asset", limit: 1 }),
    ]);
  return {
    primary,
    budgets,
    recent: recent.items,
    unsorted: { items: unsorted.items, total: unsorted.total },
    bills: billsInPeriod(bills, month, day),
    totals: months[0].byCurrency,
    empty: assets.accounts.length === 0,
  };
}

export const useToday = () => {
  const day = today();
  return useRead(
    ["today", day.slice(0, 7)],
    (client) => loadToday(client, day),
    {
      keep: true,
    },
  );
};

/** Accounts, payees, categories: kept, so adding works without a connection. */
export const useChoices = () =>
  useRead(["choices"], (client) => loadEntryOptions(client, today()), {
    keep: true,
  });

export const useBudgets = (month: Period, enabled = true) =>
  useRead(
    ["budgets", month.key],
    async (client) => {
      const [primary, lines] = await Promise.all([
        getPrimaryCurrency(client),
        loadBudgetMonth(client, month),
      ]);
      return { primary, lines };
    },
    { keep: true, enabled },
  );

export const useBills = (month: Period, enabled = true) =>
  useRead(
    ["bills", month.key],
    async (client) => {
      const [primary, bills] = await Promise.all([
        getPrimaryCurrency(client),
        listBills(client, false, month),
      ]);
      return { primary, bills, due: billsInPeriod(bills, month, today()) };
    },
    { keep: true, enabled },
  );

export const useGoals = (enabled = true) =>
  useRead(["goals"], listPiggyBanks, { keep: true, enabled });

export const useAccounts = () =>
  useRead(
    ["accounts"],
    async (client) => {
      const day = today();
      const [primary, list, months] = await Promise.all([
        getPrimaryCurrency(client),
        listAccounts(client, { limit: 500 }),
        loadMonths(client, [resolvePeriod(undefined, day)], day),
      ]);
      return {
        primary,
        accounts: list.accounts.filter(
          (account) => account.type === "asset" || account.type === "liability",
        ),
        totals: months[0].byCurrency,
      };
    },
    { keep: true },
  );
