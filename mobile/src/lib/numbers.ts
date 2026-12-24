import { parseAmount } from "../../../src/features/entry/draft.ts";

/** "1.250,00" as "1250.00". Unreadable input stays, so a check can say so. */
export function amountOf(typed: string): string {
  const text = typed.trim();
  if (!text) return "";
  const negative = /^[-−]/.test(text);
  const parsed = parseAmount(negative ? text.slice(1) : text);
  return parsed === null ? text : `${negative ? "-" : ""}${parsed}`;
}
