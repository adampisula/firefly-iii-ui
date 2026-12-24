import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import type { EntryOptions } from "../../../../src/features/entry/draft.ts";
import { idFor } from "../../../../src/features/recurrences/lookup.ts";
import {
  getRecurrence,
  recurrencePayload,
  REPEATS,
  validateRecurrenceDraft,
  type RecurrenceDraft,
  type RecurrenceRecord,
} from "../../../../src/features/recurrences/service.ts";
import { tidyAmount } from "../../../../src/lib/finance/decimal.ts";
import { requireValid } from "../../../../src/lib/forms.ts";
import { addDays } from "../../../../src/lib/period.ts";
import { useChoices } from "@/lib/loaders";
import { amountOf } from "@/lib/numbers";
import { useChange, useRead } from "@/lib/query";
import { today } from "@/lib/today";
import { AmountField, DateField, Field, Select, Toggle } from "@/ui/fields";
import { FormScreen } from "@/ui/form";
import { Card, SubHead, Segments, T } from "@/ui/kit";
import { Loaded, Screen } from "@/ui/screen";

export default function EditRecurring() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const read = useRead(
    ["recurring", id],
    (client) => getRecurrence(client, id ?? ""),
    { enabled: Boolean(id) },
  );
  const choices = useChoices();
  if ((id && !read.data) || !choices.data)
    return (
      <Screen>
        <SubHead title="Recurring" close />
        <Loaded read={choices.data ? read : choices}>{() => null}</Loaded>
      </Screen>
    );
  return <Form item={read.data ?? undefined} options={choices.data} />;
}

function Form({
  item,
  options,
}: {
  item?: RecurrenceRecord;
  options: EntryOptions;
}) {
  const change = useChange();
  const { errors } = change;
  const line = item?.transactions[0];
  const incoming = item?.type === "deposit";
  const split = (item?.transactions.length ?? 0) > 1;
  const [draft, setDraft] = useState<RecurrenceDraft>({
    type: item?.type ?? "withdrawal",
    title: item?.title ?? "",
    amount: tidyAmount(line?.amount ?? ""),
    accountId:
      (incoming ? line?.destinationId : line?.sourceId) ??
      options.accounts[0]?.id ??
      "",
    payee: (incoming ? line?.sourceName : line?.destinationName) ?? "",
    toAccountId: item?.type === "transfer" ? (line?.destinationId ?? "") : "",
    currencyCode: line?.currencyCode ?? "",
    category: line?.categoryName ?? "",
    budgetId: line?.budgetId ?? "",
    firstDate: item?.firstDate.slice(0, 10) ?? addDays(today(), 1),
    repeats: item?.repetitions[0]?.type ?? "monthly",
    skip: String(item?.repetitions[0]?.skip ?? 0),
    until: item?.repeatUntil?.slice(0, 10) ?? "",
    applyRules: item?.applyRules ?? true,
    active: item?.active ?? true,
    notes: item?.notes ?? "",
  });
  const patch = (next: Partial<RecurrenceDraft>) =>
    setDraft((now) => ({ ...now, ...next }));
  const transfer = draft.type === "transfer";
  const accounts = options.accounts.map((account) => ({
    value: account.id,
    label: account.name,
  }));
  const people = (
    draft.type === "deposit" ? options.payers : options.payees
  ).map((entry) => ({ value: entry.name, label: entry.name }));
  const code =
    options.accounts.find((account) => account.id === draft.accountId)
      ?.currencyCode ?? "EUR";
  return (
    <FormScreen
      title={item ? "Edit recurring" : "New recurring"}
      change={change}
      saved={item ? "Saved" : `${draft.title.trim()} added`}
      onSave={async (client) => {
        const ready = {
          ...draft,
          amount: amountOf(draft.amount),
          currencyCode: code,
        };
        requireValid(
          validateRecurrenceDraft(
            split
              ? {
                  ...ready,
                  amount: "1",
                  accountId: "0",
                  toAccountId: "1",
                  payee: "-",
                }
              : ready,
          ),
        );
        const ids = split
          ? { other: "", category: null }
          : {
              other: transfer
                ? ready.toAccountId
                : await idFor(
                    client,
                    ready.payee,
                    ready.type === "deposit" ? "revenue" : "expense",
                  ),
              category: ready.category.trim()
                ? await idFor(client, ready.category, "category")
                : null,
            };
        const body = recurrencePayload(ready, ids, item);
        await (item
          ? client.request("recurrences.update", {
              pathParameters: { recurrence: item.id },
              body,
            })
          : client.request("recurrences.store", { body }));
      }}
      remove={
        item
          ? {
              label: "Delete recurring",
              text: "Transactions it already made stay in your accounts.",
              done: "Deleted",
              to: "/recurring",
              run: (client) =>
                client.request("recurrences.delete", {
                  pathParameters: { recurrence: item.id },
                }),
            }
          : undefined
      }
    >
      {item ? null : (
        <Segments
          options={[
            { value: "withdrawal", label: "Expense" },
            { value: "deposit", label: "Income" },
            { value: "transfer", label: "Transfer" },
          ]}
          value={draft.type}
          onChange={(type) => patch({ type, payee: "" })}
        />
      )}
      <Field
        label="Name"
        value={draft.title}
        onChange={(title) => patch({ title })}
        error={errors.title}
        placeholder="Money to savings"
        autoFocus={!item}
      />
      {split ? (
        <Card>
          <T muted>
            This one has several parts. Change their amounts in the web app.
          </T>
        </Card>
      ) : (
        <>
          <AmountField
            label={`Amount in ${code}`}
            value={draft.amount}
            onChange={(amount) => patch({ amount })}
            error={errors.amount}
          />
          <Select
            label={transfer ? "From" : "Account"}
            value={draft.accountId}
            options={accounts}
            onChange={(accountId) => patch({ accountId })}
            error={errors.accountId}
          />
          {transfer ? (
            <Select
              label="To"
              value={draft.toAccountId}
              options={accounts}
              onChange={(toAccountId) => patch({ toAccountId })}
              error={errors.toAccountId}
            />
          ) : (
            <Select
              label={draft.type === "deposit" ? "Who pays you" : "Payee"}
              value={draft.payee}
              text={draft.payee}
              options={people}
              onChange={(payee) => patch({ payee })}
              create={(name) => `Use “${name}”`}
              error={errors.payee}
            />
          )}
          <Select
            label="Category"
            value={draft.category}
            text={draft.category}
            options={[
              { value: "", label: "No category" },
              ...options.categories.map((name) => ({
                value: name,
                label: name,
              })),
            ]}
            onChange={(category) => patch({ category })}
            create={(name) => `New category “${name}”`}
          />
          {draft.type === "withdrawal" ? (
            <Select
              label="Budget"
              value={draft.budgetId}
              options={[
                { value: "", label: "No budget" },
                ...options.budgets.map((budget) => ({
                  value: budget.id,
                  label: budget.name,
                })),
              ]}
              onChange={(budgetId) => patch({ budgetId })}
            />
          ) : null}
        </>
      )}
      <Select
        label="How often"
        value={draft.repeats}
        options={REPEATS}
        onChange={(repeats) => patch({ repeats })}
        error={errors.repeats}
      />
      <DateField
        label="First time"
        value={draft.firstDate}
        onChange={(firstDate) => patch({ firstDate })}
        error={errors.firstDate ?? errors.first_date}
      />
      <DateField
        label="Until"
        value={draft.until}
        onChange={(until) => patch({ until })}
        error={errors.until}
        clear="No end date"
      />
      {item ? (
        <Toggle
          label="Active"
          note="Off: Firefly makes no new transactions."
          value={draft.active}
          onChange={(active) => patch({ active })}
        />
      ) : null}
    </FormScreen>
  );
}
