import { amount, checked, value } from "../../lib/forms.ts";
import type { BillDraft } from "./service";

export function billDraftFromForm(formData: FormData): BillDraft {
  return {
    name: value(formData, "name"),
    amountMin: amount(formData, "amount_min"),
    // One amount is enough for a price that never changes.
    amountMax: amount(formData, "amount_max") || amount(formData, "amount_min"),
    currencyCode: value(formData, "currency_code"),
    date: value(formData, "date"),
    endDate: value(formData, "end_date"),
    extensionDate: value(formData, "extension_date"),
    repeatFreq: value(formData, "repeat_freq"),
    skip: value(formData, "skip").trim(),
    active: checked(formData, "active", true),
    notes: value(formData, "notes"),
    objectGroupTitle: value(formData, "object_group_title"),
  };
}

export { value };
