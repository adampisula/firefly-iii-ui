import type { createApiClient } from "../../lib/api/client.ts";

export type ApiClient = ReturnType<typeof createApiClient>;

export interface AccountRecord {
  id: string;
  name: string;
  type: string;
  role: string | null;
  active: boolean;
  includeNetWorth: boolean;
  currentBalance: string;
  currencyCode: string;
  currencySymbol: string;
  decimalPlaces: number;
  openingBalance: string | null;
  openingBalanceDate: string | null;
  virtualBalance: string | null;
  iban: string | null;
  bic: string | null;
  accountNumber: string | null;
  notes: string | null;
  liabilityType: string | null;
  liabilityDirection: string | null;
  interest: string | null;
  interestPeriod: string | null;
  creditCardType: string | null;
  monthlyPaymentDate: string | null;
  lastActivity: string | null;
}

export interface AccountList {
  accounts: readonly AccountRecord[];
  page: number;
  pageCount: number;
  total: number | null;
}

export const ACCOUNT_TYPES = [
  { value: "asset", label: "Account" },
  { value: "expense", label: "Payee" },
  { value: "revenue", label: "Payer" },
  { value: "liability", label: "Loan or debt" },
] as const;

export const ASSET_ROLES = [
  { value: "defaultAsset", label: "Checking account" },
  { value: "savingAsset", label: "Savings account" },
  { value: "sharedAsset", label: "Shared account" },
  { value: "ccAsset", label: "Credit card" },
  { value: "cashWalletAsset", label: "Cash" },
] as const;

export const LIABILITY_TYPES = [
  { value: "loan", label: "Loan" },
  { value: "mortgage", label: "Mortgage" },
  { value: "debt", label: "Other debt" },
] as const;

/** Firefly's words: "debit" is money the user owes. */
export const LIABILITY_DIRECTIONS = [
  { value: "debit", label: "I owe this" },
  { value: "credit", label: "It is owed to me" },
] as const;

/** The API accepts only these three. */
export const INTEREST_PERIODS = ["yearly", "monthly", "daily"] as const;

export interface AccountDraft {
  name: string;
  type: string;
  accountRole: string;
  currencyCode: string;
  active: boolean;
  includeNetWorth: boolean;
  openingBalance: string;
  openingBalanceDate: string;
  virtualBalance: string;
  iban: string;
  bic: string;
  accountNumber: string;
  notes: string;
  creditCardType: string;
  monthlyPaymentDate: string;
  liabilityType: string;
  liabilityDirection: string;
  interest: string;
  interestPeriod: string;
}

export type FieldErrors = Record<string, string>;

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function nullableText(value: unknown): string | null {
  const result = text(value);
  return result ? result : null;
}

function bool(value: unknown, fallback = true): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function numberValue(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function mapAccountResource(resource: unknown): AccountRecord | null {
  const root = asRecord(resource);
  const id = text(root.id);
  const attributes = asRecord(root.attributes);
  const name = text(attributes.name);
  // Firefly accepts "liability" but reads it back as "liabilities".
  const rawType = text(attributes.type);
  const type = rawType === "liabilities" ? "liability" : rawType;
  if (!id || !name || !type) return null;
  return {
    id,
    name,
    type,
    role: nullableText(attributes.account_role),
    active: bool(attributes.active),
    includeNetWorth: bool(attributes.include_net_worth),
    currentBalance: text(attributes.current_balance),
    currencyCode: text(attributes.currency_code),
    currencySymbol: text(attributes.currency_symbol),
    decimalPlaces: numberValue(attributes.currency_decimal_places, 2),
    openingBalance: nullableText(attributes.opening_balance),
    openingBalanceDate: nullableText(attributes.opening_balance_date),
    virtualBalance: nullableText(attributes.virtual_balance),
    iban: nullableText(attributes.iban),
    bic: nullableText(attributes.bic),
    accountNumber: nullableText(attributes.account_number),
    notes: nullableText(attributes.notes),
    liabilityType: nullableText(attributes.liability_type),
    liabilityDirection: nullableText(attributes.liability_direction),
    interest: nullableText(attributes.interest),
    interestPeriod: nullableText(attributes.interest_period),
    creditCardType: nullableText(attributes.credit_card_type),
    monthlyPaymentDate: nullableText(attributes.monthly_payment_date),
    lastActivity: nullableText(attributes.last_activity),
  };
}

export function mapAccountList(payload: unknown): AccountList {
  const root = asRecord(payload);
  const data = Array.isArray(root.data) ? root.data : [];
  const accounts = data
    .map(mapAccountResource)
    .filter((account): account is AccountRecord => account !== null);
  const pagination = asRecord(asRecord(root.meta).pagination);
  return {
    accounts,
    page: numberValue(pagination.current_page, 1),
    pageCount: Math.max(1, numberValue(pagination.total_pages, 1)),
    total:
      typeof pagination.total === "number" && Number.isFinite(pagination.total)
        ? pagination.total
        : null,
  };
}

export function mapSingleAccount(payload: unknown): AccountRecord | null {
  const root = asRecord(payload);
  return mapAccountResource(root.data);
}

const LIABILITY_SET = new Set<string>(
  LIABILITY_TYPES.map((item) => item.value),
);
const ROLE_SET = new Set<string>(ASSET_ROLES.map((item) => item.value));
const TYPE_SET = new Set<string>(ACCOUNT_TYPES.map((item) => item.value));
const INTEREST_SET = new Set<string>(INTEREST_PERIODS);

function isAmount(value: string): boolean {
  return /^-?\d+(?:\.\d+)?$/.test(value);
}

function isDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

export function validateAccountDraft(draft: AccountDraft): {
  ok: boolean;
  errors: FieldErrors;
} {
  const errors: FieldErrors = {};
  const name = draft.name.trim();
  if (!name) errors.name = "Enter an account name.";
  else if (name.length > 1024) errors.name = "Use 1024 characters or fewer.";
  if (!TYPE_SET.has(draft.type))
    errors.type = "Choose what kind of account this is.";
  if (draft.type === "asset") {
    if (!ROLE_SET.has(draft.accountRole))
      errors.accountRole = "Choose what kind of account this is.";
    if (draft.accountRole === "ccAsset") {
      if (draft.creditCardType !== "monthlyFull")
        errors.creditCardType = "Choose how the card is paid off.";
      if (!isDate(draft.monthlyPaymentDate))
        errors.monthlyPaymentDate = "Enter when the card is paid each month.";
    }
  }
  if (draft.type === "liability") {
    if (!LIABILITY_SET.has(draft.liabilityType))
      errors.liabilityType = "Choose what kind of debt this is.";
    if (
      draft.liabilityDirection !== "credit" &&
      draft.liabilityDirection !== "debit"
    )
      errors.liabilityDirection = "Choose who owes whom.";
    const interest = Number(draft.interest);
    if (
      draft.interest === "" ||
      !Number.isFinite(interest) ||
      interest < 0 ||
      interest > 100
    )
      errors.interest = "Enter an interest rate from 0 to 100.";
    if (!INTEREST_SET.has(draft.interestPeriod))
      errors.interestPeriod = "Choose how often interest is added.";
  }
  if (draft.openingBalance && !isAmount(draft.openingBalance))
    errors.openingBalance = "Enter an amount, such as 250.00.";
  if ((draft.openingBalance === "") !== (draft.openingBalanceDate === "")) {
    errors[draft.openingBalance ? "openingBalanceDate" : "openingBalance"] =
      "Enter both the starting balance and its date.";
  }
  if (draft.openingBalanceDate && !isDate(draft.openingBalanceDate))
    errors.openingBalanceDate = "Enter a valid opening balance date.";
  if (draft.virtualBalance && !isAmount(draft.virtualBalance))
    errors.virtualBalance = "Enter an amount, such as 250.00.";
  if (draft.notes.length > 32768) errors.notes = "Notes are too long.";
  return { ok: Object.keys(errors).length === 0, errors };
}

export function accountPayload(
  draft: AccountDraft,
  editing = false,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    name: draft.name.trim(),
    type: draft.type,
    active: draft.active,
    include_net_worth: draft.includeNetWorth,
    currency_code: draft.currencyCode,
  };
  const own = draft.type === "asset";
  const owed = draft.type === "liability";
  // While editing, an emptied field is sent so that Firefly clears it.
  const optional: [string, string, boolean][] = [
    ["opening_balance", draft.openingBalance, own],
    ["opening_balance_date", draft.openingBalanceDate, own],
    ["virtual_balance", draft.virtualBalance, own],
    ["iban", draft.iban.trim(), true],
    ["bic", draft.bic.trim(), true],
    ["account_number", draft.accountNumber.trim(), true],
    ["notes", draft.notes, true],
  ];
  for (const [key, value, clearable] of optional) {
    if (value !== "" || (editing && clearable)) payload[key] = value;
  }
  if (own) {
    payload.account_role = draft.accountRole;
    if (draft.accountRole === "ccAsset") {
      payload.credit_card_type = draft.creditCardType;
      payload.monthly_payment_date = draft.monthlyPaymentDate;
    }
  }
  if (owed) {
    // The opening balance is the debt; Firefly derives the sign itself.
    payload.liability_type = draft.liabilityType;
    payload.liability_direction = draft.liabilityDirection;
    payload.interest = draft.interest;
    payload.interest_period = draft.interestPeriod;
  }
  return payload;
}

export async function listAccounts(
  client: ApiClient,
  options: {
    type?: string;
    active?: boolean;
    page?: number;
    limit?: number;
  } = {},
): Promise<AccountList> {
  const response = await client.request("accounts.index", {
    query: {
      limit: options.limit ?? 50,
      page: options.page ?? 1,
      ...(options.type && options.type !== "all"
        ? { type: options.type === "liability" ? "liabilities" : options.type }
        : {}),
      ...(options.active === undefined ? {} : { active: options.active }),
    },
  });
  return mapAccountList(response.data);
}

export async function getAccount(
  client: ApiClient,
  id: string,
  /** The balance on this day instead of now. */
  date?: string,
): Promise<AccountRecord | null> {
  const response = await client.request("accounts.show", {
    pathParameters: { account: id },
    ...(date ? { query: { date } } : {}),
  });
  return mapSingleAccount(response.data);
}

/** "Savings account", "Mortgage", "Payee". */
export function accountTypeLabel(
  account: Pick<AccountRecord, "type" | "role" | "liabilityType">,
): string {
  const detail =
    account.type === "asset"
      ? ASSET_ROLES.find((item) => item.value === account.role)
      : account.type === "liability"
        ? LIABILITY_TYPES.find((item) => item.value === account.liabilityType)
        : undefined;
  return (
    (detail ?? ACCOUNT_TYPES.find((item) => item.value === account.type))
      ?.label ?? account.type
  );
}
