export interface CurrencyPrecision {
  code: string;
  decimalPlaces: number;
}

export interface MoneyValue extends CurrencyPrecision {
  amount: string;
}

function validatePlaces(decimalPlaces: number): void {
  if (
    !Number.isInteger(decimalPlaces) ||
    decimalPlaces < 0 ||
    decimalPlaces > 100
  ) {
    throw new RangeError(
      "Currency decimal places must be an integer from 0 to 100.",
    );
  }
}

function decimalParts(value: string): {
  negative: boolean;
  whole: string;
  fraction: string;
} {
  const match = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))$/.exec(value.trim());
  if (!match) throw new TypeError("Enter a valid decimal amount.");

  return {
    negative: match[1] === "-",
    whole: match[2] || "0",
    fraction: match[3] ?? match[4] ?? "",
  };
}

export function decimalToUnits(value: string, decimalPlaces: number): bigint {
  validatePlaces(decimalPlaces);
  const parts = decimalParts(value);
  const { negative, whole } = parts;
  // Firefly pads stored amounts to 12 places ("23.400000000000"). Zeros past
  // the currency precision carry no value; any other digit still does.
  const fraction =
    parts.fraction.slice(0, decimalPlaces) +
    parts.fraction.slice(decimalPlaces).replace(/0+$/, "");
  if (fraction.length > decimalPlaces) {
    throw new RangeError(
      `Amount has more than ${decimalPlaces} decimal places.`,
    );
  }
  const scale = 10n ** BigInt(decimalPlaces);
  const units =
    BigInt(whole) * scale + BigInt(fraction.padEnd(decimalPlaces, "0") || "0");
  return negative ? -units : units;
}

export function unitsToDecimal(units: bigint, decimalPlaces: number): string {
  validatePlaces(decimalPlaces);
  const negative = units < 0n;
  const absolute = negative ? -units : units;
  const scale = 10n ** BigInt(decimalPlaces);
  const whole = absolute / scale;
  if (decimalPlaces === 0) return `${negative ? "-" : ""}${whole}`;
  const fraction = String(absolute % scale).padStart(decimalPlaces, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

/** Rounds half away from zero. For display and totals only, never for writes. */
export function roundDecimal(value: string, decimalPlaces: number): string {
  validatePlaces(decimalPlaces);
  const { negative, whole, fraction } = decimalParts(value);
  let units = BigInt(
    whole + fraction.slice(0, decimalPlaces).padEnd(decimalPlaces, "0"),
  );
  if ((fraction[decimalPlaces] ?? "0") >= "5") units += 1n;
  return unitsToDecimal(negative ? -units : units, decimalPlaces);
}

/** Adds same-currency amounts exactly; returns "0" for an empty list. */
export function addAmounts(amounts: readonly string[], places: number): string {
  return unitsToDecimal(
    amounts.reduce(
      (total, amount) =>
        total + decimalToUnits(roundDecimal(amount || "0", places), places),
      0n,
    ),
    places,
  );
}

export function negate(value: string): string {
  const trimmed = value.trim();
  if (/^[+-]?0*(?:\.0*)?$/.test(trimmed)) return trimmed.replace(/^[+-]/, "");
  return trimmed.startsWith("-")
    ? trimmed.slice(1)
    : `-${trimmed.replace(/^\+/, "")}`;
}

export function absolute(value: string): string {
  return value.trim().replace(/^[+-]/, "");
}

export function formatMoney(value: MoneyValue, locale: string): string {
  validatePlaces(value.decimalPlaces);
  if (!/^[A-Z]{3}$/.test(value.code))
    throw new TypeError("Currency code must be a three-letter ISO code.");

  const units = decimalToUnits(
    roundDecimal(value.amount, value.decimalPlaces),
    value.decimalPlaces,
  );
  const negative = units < 0n;
  const absolute = negative ? -units : units;
  const scale = 10n ** BigInt(value.decimalPlaces);
  const whole = absolute / scale;
  const fraction =
    value.decimalPlaces === 0
      ? ""
      : String(absolute % scale).padStart(value.decimalPlaces, "0");
  const currencyFormatter = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: value.code,
    minimumFractionDigits: value.decimalPlaces,
    maximumFractionDigits: value.decimalPlaces,
  });
  const template = currencyFormatter.formatToParts(negative ? -1n : 1n);
  const integerParts = new Intl.NumberFormat(locale, {
    useGrouping: true,
    maximumFractionDigits: 0,
  }).formatToParts(whole);
  let integerWritten = false;

  return template
    .map((part) => {
      if (part.type === "integer" || part.type === "group") {
        if (integerWritten) return "";
        integerWritten = true;
        return integerParts.map((integerPart) => integerPart.value).join("");
      }
      if (part.type === "fraction") return fraction;
      return part.value;
    })
    .join("");
}

/** An amount as someone would type it: "75.000000000000" → "75", "12.5" → "12.50". */
export function tidyAmount(value: string): string {
  const match = /^(-?\d+)\.(\d*?)0*$/.exec(value);
  if (!match) return value;
  return match[2] ? `${match[1]}.${match[2].padEnd(2, "0")}` : match[1];
}
