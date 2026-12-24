import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  AUTO_BUDGET_PERIODS,
  AUTO_BUDGET_TYPES,
  budgetPayload,
  getBudget,
  validateBudgetDraft,
  type BudgetRecord,
} from "../../../../src/features/budgets/service.ts";
import { tidyAmount } from "../../../../src/lib/finance/decimal.ts";
import { requireValid } from "../../../../src/lib/forms.ts";
import { useChoices } from "@/lib/loaders";
import { amountOf } from "@/lib/numbers";
import { useChange, useRead } from "@/lib/query";
import { AmountField, Field, Select, Toggle } from "@/ui/fields";
import { FormScreen } from "@/ui/form";
import { SubHead } from "@/ui/kit";
import { Loaded, Screen } from "@/ui/screen";

const PERIODS: Readonly<Record<string, string>> = {
  monthly: "Every month",
  weekly: "Every week",
  quarterly: "Every quarter",
  "half-year": "Every half year",
  yearly: "Every year",
};

export default function EditBudget() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const read = useRead(
    ["budget", id],
    (client) => getBudget(client, id ?? ""),
    {
      enabled: Boolean(id),
    },
  );
  if (id && !read.data)
    return (
      <Screen>
        <SubHead title="Budget" close />
        <Loaded read={read}>{() => null}</Loaded>
      </Screen>
    );
  return <Form budget={read.data ?? undefined} />;
}

function Form({ budget }: { budget?: BudgetRecord }) {
  const change = useChange();
  const currencies = useChoices().data?.currencies ?? [];
  const [name, setName] = useState(budget?.name ?? "");
  const [kind, setKind] = useState(budget?.autoBudgetType ?? "none");
  const [amount, setAmount] = useState(
    tidyAmount(budget?.autoBudgetAmount ?? ""),
  );
  const [every, setEvery] = useState(budget?.autoBudgetPeriod ?? "monthly");
  const [code, setCode] = useState(budget?.currencyCode ?? "");
  const [active, setActive] = useState(budget?.active ?? true);
  const currency = code || currencies[0]?.code || "EUR";
  return (
    <FormScreen
      title={budget ? "Edit budget" : "New budget"}
      change={change}
      saved={budget ? "Budget saved" : `${name.trim()} added`}
      onSave={async (client) => {
        const draft = {
          name,
          active,
          order: "",
          notes: budget?.notes ?? "",
          autoBudgetType: kind,
          autoBudgetAmount: amountOf(amount),
          autoBudgetPeriod: every,
          currencyCode: currency,
        };
        requireValid(validateBudgetDraft(draft));
        await (budget
          ? client.request("budgets.update", {
              pathParameters: { budget: budget.id },
              body: budgetPayload(draft, budget),
            })
          : client.request("budgets.store", { body: budgetPayload(draft) }));
      }}
      remove={
        budget
          ? {
              label: "Delete budget",
              text: "The transactions stay, but they lose this budget and its limits.",
              done: "Budget deleted",
              to: "/plan",
              run: (client) =>
                client.request("budgets.delete", {
                  pathParameters: { budget: budget.id },
                }),
            }
          : undefined
      }
    >
      <Field
        label="Name"
        value={name}
        onChange={setName}
        error={change.errors.name}
        placeholder="Groceries"
        autoFocus={!budget}
      />
      <Select
        label="Limit"
        value={kind}
        options={AUTO_BUDGET_TYPES}
        onChange={setKind}
      />
      {kind === "none" ? null : (
        <>
          <AmountField
            label={`Amount in ${currency}`}
            value={amount}
            onChange={setAmount}
            error={
              change.errors.autoBudgetAmount ?? change.errors.auto_budget_amount
            }
          />
          <Select
            label="How often"
            value={every}
            options={AUTO_BUDGET_PERIODS.map((value) => ({
              value,
              label: PERIODS[value],
            }))}
            onChange={setEvery}
            error={change.errors.autoBudgetPeriod}
          />
          {currencies.length > 1 ? (
            <Select
              label="Currency"
              value={currency}
              options={currencies.map((item) => ({
                value: item.code,
                label: `${item.name} (${item.code})`,
              }))}
              onChange={setCode}
            />
          ) : null}
        </>
      )}
      {budget ? (
        <Toggle label="In use" value={active} onChange={setActive} />
      ) : null}
    </FormScreen>
  );
}
