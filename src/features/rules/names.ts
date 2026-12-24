import { loadEntryOptions } from "@/features/entry/server";
import { listPiggyBanks } from "@/features/piggy-banks/service";
import { settle } from "@/lib/page-context";
import type { RuleNames } from "./rule-editor";
import type { ApiClient } from "./service";

export async function ruleNames(client: ApiClient): Promise<RuleNames> {
  const [options, goals] = await Promise.all([
    loadEntryOptions(client),
    settle(listPiggyBanks(client), []),
  ]);
  const name = (item: { name: string }) => item.name;
  return {
    category: options.categories,
    budget: options.budgets.map(name),
    tag: options.tags,
    bill: options.bills.map(name),
    account: [...options.accounts, ...options.payers].map(name),
    payee: [...options.payees, ...options.payers].map(name),
    goal: goals.map(name),
    currency: options.currencies.map((currency) => currency.code),
  };
}
