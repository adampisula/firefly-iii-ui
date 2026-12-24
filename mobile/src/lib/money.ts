import { roundDecimal } from "../../../src/lib/finance/decimal.ts";

interface Shape {
  before: string;
  after: string;
  group: string;
  decimal: string;
}

const shapes = new Map<string, Shape>();

/**
 * How this phone writes a currency. Read from formatted samples, because
 * formatToParts is missing on some JavaScript engines.
 */
function shapeFor(locale: string, code: string): Shape {
  const key = `${locale}|${code}`;
  const known = shapes.get(key);
  if (known) return known;
  const plain = (value: number, digits: number) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);
  const decimal = /1(\D+)5/.exec(plain(1.5, 1))?.[1] ?? ".";
  const group = /11(\D*)111/.exec(plain(11111, 0))?.[1] ?? "";
  let before = `${code} `;
  let after = "";
  try {
    const sample = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: code,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(1);
    [before = "", after = ""] = sample.split("1");
  } catch {
    // Not an ISO currency: its code goes in front.
  }
  const shape = { before, after, group, decimal };
  shapes.set(key, shape);
  return shape;
}

export function phoneLocale(): string {
  return Intl.DateTimeFormat().resolvedOptions().locale || "en-GB";
}

export function decimalMark(locale = phoneLocale()): string {
  return shapeFor(locale, "EUR").decimal;
}

export interface MoneyLook {
  /** Put a plus before money that comes in. */
  plus?: boolean;
  /** Leave out ".00". */
  short?: boolean;
  locale?: string;
}

/** An exact decimal string as this phone writes money. Never a float. */
export function formatAmount(
  amount: string,
  code: string,
  places: number,
  look: MoneyLook = {},
): string {
  const shape = shapeFor(look.locale ?? phoneLocale(), code);
  const rounded = roundDecimal(amount || "0", places);
  const negative = rounded.startsWith("-") && /[1-9]/.test(rounded);
  const [whole, fraction = ""] = rounded.replace("-", "").split(".");
  const digits =
    whole.replace(/\B(?=(\d{3})+$)/g, shape.group) +
    (fraction && !(look.short && /^0+$/.test(fraction))
      ? shape.decimal + fraction
      : "");
  const sign = negative ? "−" : look.plus && /[1-9]/.test(rounded) ? "+" : "";
  return `${sign}${shape.before}${digits}${shape.after}`;
}

/** The same amount as a screen reader should say it. */
export function spokenAmount(
  amount: string,
  code: string,
  places: number,
): string {
  const text = formatAmount(amount, code, places);
  return text.startsWith("−") ? `minus ${text.slice(1)}` : text;
}
