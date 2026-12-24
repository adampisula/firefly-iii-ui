"use client";

import {
  ActionButton,
  EntityForm,
  type FormField,
} from "@/components/kit/form";
import { deleteBillAction, saveBillAction } from "./actions";
import { frequencyLabel, REPEAT_FREQUENCIES, type BillRecord } from "./service";

export function BillForm({
  bill,
  currencies,
  groups,
  today,
}: {
  bill?: BillRecord;
  currencies: readonly { value: string; label: string }[];
  groups: readonly string[];
  today: string;
}) {
  const once = "Firefly can change this date later, but not remove it.";
  const fields: FormField[] = [
    {
      name: "name",
      label: "Name",
      value: bill?.name,
      required: true,
      placeholder: "Internet",
      wide: true,
    },
    {
      name: "amount_min",
      label: "Amount",
      kind: "amount",
      value: bill?.amountMin,
      required: true,
      placeholder: "0.00",
    },
    {
      name: "amount_max",
      label: "Up to (optional)",
      kind: "amount",
      value: bill && bill.amountMax !== bill.amountMin ? bill.amountMax : "",
      placeholder: "0.00",
      hint: "Only if the amount changes from time to time.",
    },
    {
      name: "currency_code",
      label: "Currency",
      kind: "select",
      options: currencies,
      value: bill?.currencyCode,
      show: () => currencies.length > 1,
    },
    {
      name: "repeat_freq",
      label: "Repeats",
      kind: "select",
      options: REPEAT_FREQUENCIES.map((value) => ({
        value,
        label: frequencyLabel({ repeatFreq: value, skip: 0 }),
      })),
      value: bill?.repeatFreq,
    },
    {
      name: "date",
      label: bill ? "Counts from" : "Next payment on",
      kind: "date",
      value: bill?.date.slice(0, 10) ?? today,
      required: true,
    },
    {
      name: "object_group_title",
      label: "Group",
      value: bill?.objectGroupTitle,
      suggestions: groups,
      placeholder: "None",
      extra: true,
    },
    {
      name: "skip",
      label: "Periods to skip in between",
      kind: "whole",
      value: bill?.skip ?? 0,
      hint: "1 means every other month, week or year.",
      extra: true,
    },
    {
      name: "extension_date",
      label: "Cancel or renew before",
      kind: "date",
      value: bill?.extensionDate?.slice(0, 10),
      hint: once,
      extra: true,
    },
    {
      name: "end_date",
      label: "Contract ends",
      kind: "date",
      value: bill?.endDate?.slice(0, 10),
      hint: once,
      extra: true,
    },
    {
      name: "notes",
      label: "Notes",
      kind: "notes",
      value: bill?.notes,
      extra: true,
    },
    ...(bill
      ? [
          {
            name: "active",
            label: "Still running",
            kind: "check" as const,
            value: bill.active,
            hint: "Untick when you cancelled it. Past payments stay.",
          },
        ]
      : []),
  ];
  return (
    <EntityForm
      action={saveBillAction}
      hidden={bill ? { id: bill.id } : undefined}
      fields={fields}
      submit={bill ? "Save changes" : "Add subscription"}
    />
  );
}

export function DeleteBill({ id, name }: { id: string; name: string }) {
  return (
    <ActionButton
      action={deleteBillAction}
      fields={{ id }}
      label="Delete"
      title={`Delete ${name}?`}
      confirmLabel="Delete subscription"
    >
      <p>
        Past payments stay, but are no longer linked to it. This cannot be
        undone. If you only cancelled it, edit it and untick “Still running”.
      </p>
    </ActionButton>
  );
}
