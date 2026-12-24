"use client";

import {
  ActionButton,
  EntityForm,
  type FormField,
} from "@/components/kit/form";
import {
  deleteRecurrenceAction,
  saveRecurrenceAction,
  triggerRecurrenceAction,
} from "./actions";
import { REPEATS, type RecurrenceRecord } from "./service";

export interface RecurrenceChoices {
  accounts: readonly { value: string; label: string; currency: string }[];
  payees: readonly string[];
  payers: readonly string[];
  categories: readonly string[];
  budgets: readonly { value: string; label: string }[];
}

const TYPES = [
  { value: "withdrawal", label: "Expense" },
  { value: "deposit", label: "Income" },
  { value: "transfer", label: "Transfer" },
];

export function RecurrenceForm({
  recurrence,
  choices,
  tomorrow,
}: {
  recurrence?: RecurrenceRecord;
  choices: RecurrenceChoices;
  tomorrow: string;
}) {
  const line = recurrence?.transactions[0];
  const split = (recurrence?.transactions.length ?? 1) > 1;
  const incoming = recurrence?.type === "deposit";
  const type = recurrence?.type ?? "withdrawal";
  const rep = recurrence?.repetitions[0];
  const single = () => !split;
  const kind = (values: Readonly<Record<string, string>>) =>
    recurrence ? type : values.type;
  const fields: FormField[] = [
    ...(recurrence
      ? []
      : [
          {
            name: "type",
            label: "Kind",
            kind: "select" as const,
            options: TYPES,
          },
        ]),
    {
      name: "title",
      label: "Name",
      value: recurrence?.title,
      required: true,
      placeholder: "Rent",
    },
    {
      name: "amount",
      label: "Amount",
      kind: "amount",
      value: line?.amount,
      required: true,
      placeholder: "0.00",
      show: single,
    },
    {
      name: "account_id",
      label: "Account",
      kind: "select",
      options: choices.accounts,
      value: incoming ? line?.destinationId : line?.sourceId,
      show: single,
    },
    {
      name: "to_account_id",
      label: "To account",
      kind: "select",
      options: choices.accounts,
      value: line?.destinationId ?? choices.accounts[1]?.value,
      show: (values) => !split && kind(values) === "transfer",
    },
    {
      name: "payee",
      label: "Payee or payer",
      value: incoming ? line?.sourceName : line?.destinationName,
      suggestions: [...choices.payees, ...choices.payers],
      show: (values) => !split && kind(values) !== "transfer",
    },
    {
      name: "category",
      label: "Category",
      value: line?.categoryName,
      suggestions: choices.categories,
      placeholder: "None",
      show: single,
    },
    {
      name: "budget_id",
      label: "Budget",
      kind: "select",
      options: [{ value: "", label: "None" }, ...choices.budgets],
      value: line?.budgetId ?? "",
      show: (values) => !split && kind(values) === "withdrawal",
    },
    {
      name: "repeats",
      label: "Repeats",
      kind: "select",
      options: REPEATS,
      value: rep?.type ?? "monthly",
    },
    {
      name: "first_date",
      label: recurrence ? "Counts from" : "First time on",
      kind: "date",
      value: recurrence?.firstDate.slice(0, 10) ?? tomorrow,
      required: true,
    },
    {
      name: "skip",
      label: "Periods to skip in between",
      kind: "whole",
      value: rep?.skip ?? 0,
      hint: "1 means every other day, week, month or year.",
      extra: true,
    },
    {
      name: "until",
      label: "Stop after",
      kind: "date",
      value: recurrence?.repeatUntil?.slice(0, 10),
      extra: true,
    },
    {
      name: "notes",
      label: "Notes",
      kind: "notes",
      value: recurrence?.notes,
      extra: true,
    },
    {
      name: "apply_rules",
      label: "Apply my rules to it",
      kind: "check",
      value: recurrence?.applyRules ?? true,
      extra: true,
    },
    ...(recurrence
      ? [
          {
            name: "active",
            label: "Turned on",
            kind: "check" as const,
            value: recurrence.active,
          },
        ]
      : []),
  ];
  return (
    <EntityForm
      action={saveRecurrenceAction}
      hidden={recurrence ? { id: recurrence.id, type } : undefined}
      fields={fields}
      submit={recurrence ? "Save changes" : "Add recurring transaction"}
    >
      {split ? (
        <p className="k-hint">
          This one has several lines. Change their amounts in Firefly III
          itself.
        </p>
      ) : null}
    </EntityForm>
  );
}

export function DeleteRecurrence({ id, title }: { id: string; title: string }) {
  return (
    <ActionButton
      action={deleteRecurrenceAction}
      fields={{ id }}
      label="Delete"
      title={`Delete ${title}?`}
      confirmLabel="Delete"
    >
      <p>Transactions it already created stay. This cannot be undone.</p>
    </ActionButton>
  );
}

export function CreateNow({
  id,
  date,
  label,
}: {
  id: string;
  date: string;
  label: string;
}) {
  return (
    <ActionButton
      action={triggerRecurrenceAction}
      fields={{ id, date }}
      label="Create now"
      title={`Create the one for ${label}?`}
      confirmLabel="Create transaction"
      icon="plus"
      className="k-btn"
    >
      <p>
        The transaction is added with that date. Firefly will not add it a
        second time when the day comes.
      </p>
    </ActionButton>
  );
}
