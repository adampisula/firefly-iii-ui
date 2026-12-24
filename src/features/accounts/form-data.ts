import { amount, checked, value } from "../../lib/forms.ts";
import type { AccountDraft } from "./service";

export function draftFromForm(formData: FormData): AccountDraft {
  // One choice in the form covers Firefly's type plus role or loan type.
  const [type, detail = ""] = value(formData, "kind").split(":");
  const card = detail === "ccAsset";
  return {
    name: value(formData, "name"),
    type,
    accountRole: type === "asset" ? detail : "",
    currencyCode: value(formData, "currency_code"),
    active: checked(formData, "active", true),
    includeNetWorth: checked(formData, "include_net_worth", true),
    openingBalance: amount(formData, "opening_balance"),
    openingBalanceDate: value(formData, "opening_balance_date"),
    virtualBalance: amount(formData, "virtual_balance"),
    iban: value(formData, "iban"),
    bic: value(formData, "bic"),
    accountNumber: value(formData, "account_number"),
    notes: value(formData, "notes"),
    creditCardType: card ? "monthlyFull" : "",
    monthlyPaymentDate: value(formData, "monthly_payment_date"),
    liabilityType: type === "liability" ? detail : "",
    liabilityDirection: value(formData, "liability_direction"),
    interest: value(formData, "interest").trim().replace(",", "."),
    interestPeriod: value(formData, "interest_period"),
  };
}

export { value };
