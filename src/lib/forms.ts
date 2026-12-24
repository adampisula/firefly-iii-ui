import { parseAmount } from "../features/entry/draft.ts";

export function value(form: FormData, key: string): string {
  const entry = form.get(key);
  return typeof entry === "string" ? entry : "";
}

/** A box missing from the form keeps the fallback; "off" means unticked. */
export function checked(
  form: FormData,
  key: string,
  fallback = false,
): boolean {
  const entry = form.get(key);
  return entry === null ? fallback : entry === "on" || entry === "true";
}

/**
 * An amount as typed ("1.250,00", "-12,5"). Unreadable input is returned as
 * is, so validation can say so.
 */
export function amount(form: FormData, key: string): string {
  const typed = value(form, key).trim();
  if (!typed) return "";
  const negative = /^[-−]/.test(typed);
  const parsed = parseAmount(negative ? typed.slice(1) : typed);
  return parsed === null ? typed : `${negative ? "-" : ""}${parsed}`;
}

export interface FormState {
  ok: boolean;
  message: string;
  errors: Record<string, string>;
  /** Where to go after saving, for example the new record. */
  href?: string;
}

/** Input we refuse before asking Firefly. */
export class FormProblem extends Error {
  readonly errors: Record<string, string>;
  constructor(message: string, errors: Record<string, string> = {}) {
    super(message);
    this.errors = errors;
  }
}

export function requireValid(validation: {
  ok: boolean;
  errors: Record<string, string>;
}) {
  if (!validation.ok)
    throw new FormProblem("Check the marked fields.", validation.errors);
}

/** A record id from the form. Ids end up in URLs, so only digits pass. */
export function recordId(form: FormData, key = "id"): string {
  const id = value(form, key);
  if (!/^\d+$/.test(id))
    throw new FormProblem("This record cannot be changed. Reload the page.");
  return id;
}
