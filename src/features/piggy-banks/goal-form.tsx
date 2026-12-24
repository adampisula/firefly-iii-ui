"use client";

import {
  ActionButton,
  EntityForm,
  type FormField,
} from "@/components/kit/form";
import {
  deletePiggyAction,
  moveGoalMoneyAction,
  savePiggyAction,
} from "./actions";
import type { PiggyBankRecord } from "./service";

export interface GoalAccount {
  id: string;
  name: string;
  currencyCode: string;
}

export function GoalForm({
  goal,
  accounts,
  groups,
  today,
}: {
  goal?: PiggyBankRecord;
  accounts: readonly GoalAccount[];
  groups: readonly string[];
  today: string;
}) {
  const fields: FormField[] = [
    {
      name: "name",
      label: "What are you saving for?",
      value: goal?.name,
      required: true,
      placeholder: "Summer holiday",
      wide: true,
    },
    {
      name: "target_amount",
      label: "Target",
      kind: "amount",
      value: goal?.targetAmount || "",
      placeholder: "0.00",
      hint: "0 to save without a target.",
      required: true,
    },
    {
      name: "target_date",
      label: "By when (optional)",
      kind: "date",
      value: goal?.targetDate?.slice(0, 10),
    },
    ...(goal
      ? []
      : [
          {
            name: "account_id",
            label: "Kept in",
            kind: "select" as const,
            options: accounts.map((account) => ({
              value: account.id,
              label: account.name,
            })),
          },
          {
            name: "current_amount",
            label: "Already saved",
            kind: "amount" as const,
            placeholder: "0.00",
          },
        ]),
    {
      name: "object_group_title",
      label: "Group",
      value: goal?.objectGroupTitle,
      suggestions: groups,
      placeholder: "None",
      extra: true,
    },
    {
      name: "notes",
      label: "Notes",
      kind: "notes",
      value: goal?.notes,
      extra: true,
    },
  ];
  return (
    <EntityForm
      action={savePiggyAction}
      hidden={{
        ...(goal ? { id: goal.id, currency_code: goal.currencyCode } : {}),
        start_date: goal?.startDate?.slice(0, 10) ?? today,
      }}
      fields={fields}
      submit={goal ? "Save changes" : "Add goal"}
    />
  );
}

export function MoveMoneyForm({
  goal,
  out = false,
}: {
  goal: Pick<PiggyBankRecord, "id" | "accounts" | "currencyCode">;
  out?: boolean;
}) {
  return (
    <EntityForm
      action={moveGoalMoneyAction}
      hidden={{
        id: goal.id,
        direction: out ? "out" : "in",
        ...(goal.accounts.length === 1
          ? { account_id: goal.accounts[0].accountId }
          : {}),
      }}
      fields={[
        {
          name: "amount",
          label: `Amount (${goal.currencyCode})`,
          kind: "amount",
          required: true,
          placeholder: "0.00",
          hint: out
            ? "The money stays in your account; it is just no longer reserved."
            : "Nothing moves at your bank. This reserves money you already have.",
        },
        ...(goal.accounts.length > 1
          ? [
              {
                name: "account_id",
                label: out ? "Saved in" : "From",
                kind: "select" as const,
                options: goal.accounts.map((account) => ({
                  value: account.accountId,
                  label: account.name,
                })),
              },
            ]
          : []),
      ]}
      submit={out ? "Take out" : "Add money"}
    />
  );
}

export function DeleteGoal({ id, name }: { id: string; name: string }) {
  return (
    <ActionButton
      action={deletePiggyAction}
      fields={{ id }}
      label="Delete"
      title={`Delete ${name}?`}
      confirmLabel="Delete goal"
    >
      <p>
        The money stays in your account and is free to spend again. The history
        of this goal is lost.
      </p>
    </ActionButton>
  );
}
