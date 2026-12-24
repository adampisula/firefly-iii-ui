"use server";

import { runAction } from "@/lib/form-action";
import { FormProblem, requireValid, value, type FormState } from "@/lib/forms";
import {
  currencyChanges,
  currencyPayload,
  getCurrency,
  validateCurrencyDraft,
  validateRate,
  type CurrencyDraft,
} from "./service";

function currencyCode(form: FormData, key: string): string {
  const code = value(form, key).toUpperCase();
  if (!/^[A-Z0-9]{3,51}$/.test(code))
    throw new FormProblem("Choose a currency.");
  return code;
}

export async function saveCurrencyAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const draft: CurrencyDraft = {
      name: value(form, "name"),
      code: value(form, "code"),
      symbol: value(form, "symbol"),
      decimalPlaces: value(form, "decimal_places"),
    };
    requireValid(validateCurrencyDraft(draft));
    if (form.get("original_code")) {
      const code = currencyCode(form, "original_code");
      const existing = await getCurrency(client, code);
      if (!existing) throw new FormProblem("This currency no longer exists.");
      await client.request("currencies.update", {
        pathParameters: { currencyCode: code },
        body: currencyChanges(draft, existing),
      });
      return { message: "Currency saved" };
    }
    await client.request("currencies.store", { body: currencyPayload(draft) });
    return { message: `${draft.name.trim()} added` };
  });
}

const CHANGES = {
  primary: ["currencies.primary", "is now your main currency"],
  enable: ["currencies.enable", "turned on"],
  disable: ["currencies.disable", "turned off"],
} as const;

export async function currencyToggleAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const code = currencyCode(form, "code");
    const change = CHANGES[value(form, "action") as keyof typeof CHANGES];
    if (!change) throw new FormProblem("This cannot be changed.");
    await client.request(change[0], { pathParameters: { currencyCode: code } });
    return { message: `${code} ${change[1]}` };
  });
}

export async function deleteCurrencyAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const code = currencyCode(form, "code");
    await client.request("currencies.delete", {
      pathParameters: { currencyCode: code },
    });
    return { message: `${code} deleted`, href: "/currencies" };
  });
}

export async function saveRateAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const from = value(form, "from").toUpperCase();
    const to = value(form, "to").toUpperCase();
    const date = value(form, "date");
    const rate = value(form, "rate").trim().replace(",", ".");
    requireValid(validateRate(from, to, date, rate));
    await client.request("exchange-rates.store", {
      body: { from, to, date, rate },
    });
    return { message: "Exchange rate saved" };
  });
}

export async function deleteRateAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const date = value(form, "date");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
      throw new FormProblem("This rate cannot be deleted.");
    await client.request("exchange-rates.destroy.by-date", {
      pathParameters: {
        fromCurrencyCode: currencyCode(form, "from"),
        toCurrencyCode: currencyCode(form, "to"),
        date,
      },
    });
    return { message: "Exchange rate deleted" };
  });
}
