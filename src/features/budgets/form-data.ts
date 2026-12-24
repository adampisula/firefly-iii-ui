import { amount, checked, value } from "../../lib/forms.ts";
import type { BudgetDraft, BudgetLimitDraft } from "./service";

export function budgetDraftFromForm(formData: FormData): BudgetDraft {
  return {
    name: value(formData, "name"),
    active: checked(formData, "active", true),
    order: value(formData, "order").trim(),
    notes: value(formData, "notes"),
    autoBudgetType: value(formData, "auto_budget_type") || "none",
    autoBudgetAmount: amount(formData, "auto_budget_amount"),
    autoBudgetPeriod: value(formData, "auto_budget_period"),
    currencyCode: value(formData, "auto_budget_currency_code"),
  };
}

export function limitDraftFromForm(formData: FormData): BudgetLimitDraft {
  return {
    start: value(formData, "start"),
    end: value(formData, "end"),
    amount: amount(formData, "amount"),
    currencyCode: value(formData, "currency_code"),
  };
}

export { value };
