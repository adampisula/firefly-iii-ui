"use client";

import {
  ActionButton,
  EntityForm,
  type FormField,
} from "@/components/kit/form";
import { deleteAccountAction, saveAccountAction } from "./actions";
import {
  ASSET_ROLES,
  INTEREST_PERIODS,
  LIABILITY_DIRECTIONS,
  LIABILITY_TYPES,
  type AccountRecord,
} from "./service";

const OWN = ASSET_ROLES.map((role) => ({
  value: `asset:${role.value}`,
  label: role.label,
}));
const OWED = LIABILITY_TYPES.map((type) => ({
  value: `liability:${type.value}`,
  label: type.label,
}));
const OTHERS = [
  { value: "expense", label: "Payee (someone you pay)" },
  { value: "revenue", label: "Payer (someone who pays you)" },
];

const isOwn = (kind: string) => kind.startsWith("asset");
const isDebt = (kind: string) => kind.startsWith("liability");

function kindOf(account: AccountRecord): string {
  if (account.type === "asset")
    return `asset:${account.role ?? "defaultAsset"}`;
  if (account.type === "liability")
    return `liability:${account.liabilityType ?? "loan"}`;
  return account.type;
}

export function AccountForm({
  account,
  currencies,
  today,
}: {
  account?: AccountRecord;
  currencies: readonly { value: string; label: string }[];
  today: string;
}) {
  // Firefly cannot turn, say, a bank account into a loan.
  const kinds = !account
    ? [...OWN, ...OWED, ...OTHERS]
    : isOwn(account.type)
      ? OWN
      : isDebt(account.type)
        ? OWED
        : OTHERS.filter((item) => item.value === account.type);
  const opening = account?.openingBalance ?? "";
  const hasOpening = /[1-9]/.test(opening);
  const fields: FormField[] = [
    {
      name: "name",
      label: "Name",
      value: account?.name,
      required: true,
      placeholder: "Everyday checking",
      wide: true,
    },
    {
      name: "kind",
      label: "Kind",
      kind: "select",
      options: kinds,
      value: account ? kindOf(account) : undefined,
    },
    ...(account
      ? []
      : [
          {
            name: "currency_code",
            label: "Currency",
            kind: "select" as const,
            options: currencies,
          },
        ]),
    {
      name: "liability_direction",
      label: "Who owes whom",
      kind: "select",
      options: LIABILITY_DIRECTIONS,
      value: account?.liabilityDirection,
      show: (values) => isDebt(values.kind),
    },
    {
      name: "opening_balance",
      label: "Balance when you start",
      kind: "amount",
      value: hasOpening
        ? isDebt(account?.type ?? "")
          ? opening.replace("-", "")
          : opening
        : "",
      placeholder: "0.00",
      hint: "What is in it, or owed on it, before the first transaction here.",
      show: (values) => isOwn(values.kind) || isDebt(values.kind),
    },
    {
      name: "opening_balance_date",
      label: "On",
      kind: "date",
      value: hasOpening ? account?.openingBalanceDate?.slice(0, 10) : "",
      show: (values) => isOwn(values.kind) || isDebt(values.kind),
    },
    {
      name: "monthly_payment_date",
      label: "Paid off each month on",
      kind: "date",
      value: account?.monthlyPaymentDate?.slice(0, 10) ?? today,
      hint: "Only the day of the month counts.",
      show: (values) => values.kind === "asset:ccAsset",
    },
    {
      name: "interest",
      label: "Interest (%)",
      kind: "amount",
      value: account?.interest ?? "0",
      show: (values) => isDebt(values.kind),
    },
    {
      name: "interest_period",
      label: "Interest per",
      kind: "select",
      options: INTEREST_PERIODS.map((value) => ({
        value,
        label: { yearly: "Year", monthly: "Month", daily: "Day" }[value],
      })),
      value: account?.interestPeriod,
      show: (values) => isDebt(values.kind),
    },
    {
      name: "iban",
      label: "IBAN",
      value: account?.iban,
      extra: true,
    },
    {
      name: "account_number",
      label: "Account number",
      value: account?.accountNumber,
      extra: true,
    },
    { name: "bic", label: "BIC", value: account?.bic, extra: true },
    {
      name: "virtual_balance",
      label: "Virtual balance",
      kind: "amount",
      value: /[1-9]/.test(account?.virtualBalance ?? "")
        ? account?.virtualBalance
        : "",
      hint: "Added to the real balance, for example an overdraft.",
      extra: true,
      show: (values) => isOwn(values.kind),
    },
    {
      name: "notes",
      label: "Notes",
      kind: "notes",
      value: account?.notes,
      extra: true,
    },
    {
      name: "include_net_worth",
      label: "Count towards net worth",
      kind: "check",
      value: account?.includeNetWorth ?? true,
      extra: true,
      show: (values) => isOwn(values.kind) || isDebt(values.kind),
    },
    ...(account
      ? [
          {
            name: "active",
            label: "In use",
            kind: "check" as const,
            value: account.active,
            hint: "Untick when the account is closed. Its history stays.",
          },
        ]
      : []),
  ];
  return (
    <EntityForm
      action={saveAccountAction}
      hidden={account ? { id: account.id } : undefined}
      fields={fields}
      submit={account ? "Save changes" : "Add account"}
    />
  );
}

export function DeleteAccount({ id, name }: { id: string; name: string }) {
  return (
    <ActionButton
      action={deleteAccountAction}
      fields={{ id }}
      label="Delete"
      title={`Delete ${name}?`}
      confirmLabel="Delete account"
    >
      <p>
        All transactions of this account are deleted too, also on the other
        side. This cannot be undone. To keep the history, edit the account and
        untick “In use” instead.
      </p>
    </ActionButton>
  );
}
