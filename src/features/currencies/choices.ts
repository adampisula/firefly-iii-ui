import { listCurrencies, type ApiClient } from "./service";

/** Currencies for a select: enabled ones, the primary first. */
export async function currencyChoices(
  client: ApiClient,
): Promise<{ value: string; label: string }[]> {
  const all = await listCurrencies(client);
  const enabled = all.filter((currency) => currency.enabled);
  return (enabled.length > 0 ? enabled : all)
    .sort(
      (left, right) =>
        Number(right.primary) - Number(left.primary) ||
        left.name.localeCompare(right.name),
    )
    .map(({ code, name }) => ({ value: code, label: `${name} (${code})` }));
}
