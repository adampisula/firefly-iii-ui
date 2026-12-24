"use client";

import { useOptionalPrivacy } from "@/components/shell/privacy-context";
import { formatMoney } from "@/lib/finance/decimal";

export function MoneyDisplay({
  amount,
  currency,
  decimalPlaces,
  signed = false,
}: {
  amount: string;
  currency: string;
  decimalPlaces: number;
  /** Prefix positive amounts with "+", for money coming in. */
  signed?: boolean;
}) {
  const { privacy } = useOptionalPrivacy();
  if (privacy)
    return (
      <span className="k-money">
        <span aria-hidden="true">•••••</span>
        <span className="k-sr">Amount hidden</span>
      </span>
    );
  let formatted: string;
  try {
    formatted = formatMoney({ amount, code: currency, decimalPlaces }, "en-US");
  } catch {
    formatted = `${amount} ${currency || "(currency unknown)"}`;
  }
  const plus = signed && /[1-9]/.test(amount) && !amount.startsWith("-");
  return (
    <span className="k-money">
      {plus ? "+" : ""}
      {formatted.replace("-", "\u2212")}
    </span>
  );
}
