import { amount, value } from "../../lib/forms.ts";
import type { PiggyDraft } from "./service";
export function piggyDraftFromForm(formData: FormData): PiggyDraft {
  return {
    name: value(formData, "name"),
    targetAmount: amount(formData, "target_amount") || "0",
    startDate: value(formData, "start_date"),
    targetDate: value(formData, "target_date"),
    order: value(formData, "order").trim(),
    notes: value(formData, "notes"),
    objectGroupTitle: value(formData, "object_group_title"),
    accountId: value(formData, "account_id"),
    currentAmount: amount(formData, "current_amount") || "0",
    currencyCode: value(formData, "currency_code"),
  };
}

export { value };
