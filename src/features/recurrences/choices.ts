import { loadEntryOptions } from "@/features/entry/server";
import type { RecurrenceChoices } from "./recurrence-form";
import type { ApiClient } from "./service";

export async function recurrenceChoices(
  client: ApiClient,
): Promise<RecurrenceChoices> {
  const options = await loadEntryOptions(client);
  return {
    accounts: options.accounts.map((account) => ({
      value: account.id,
      label: account.name,
      currency: account.currencyCode,
    })),
    payees: options.payees.map((payee) => payee.name),
    payers: options.payers.map((payer) => payer.name),
    categories: options.categories,
    budgets: options.budgets.map((budget) => ({
      value: budget.id,
      label: budget.name,
    })),
  };
}
