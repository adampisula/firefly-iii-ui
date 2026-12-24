"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ActionButton,
  EntityForm,
  type FormField,
} from "@/components/kit/form";
import { toast } from "@/components/kit/toast";
import { Icon } from "@/components/ui/icon";
import { MoneyDisplay } from "@/components/kit/money";
import { tidyAmount } from "@/lib/finance/decimal";
import {
  copyLimitsAction,
  deleteBudgetAction,
  deleteLimitAction,
  saveBudgetAction,
  saveLimitAction,
} from "./actions";
import {
  AUTO_BUDGET_PERIODS,
  AUTO_BUDGET_TYPES,
  type BudgetRecord,
} from "./service";

export function BudgetForm({
  budget,
  currencies,
}: {
  budget?: BudgetRecord;
  currencies: readonly { value: string; label: string }[];
}) {
  const automatic = (values: Readonly<Record<string, string>>) =>
    values.auto_budget_type !== "none";
  const fields: FormField[] = [
    {
      name: "name",
      label: "Name",
      value: budget?.name,
      required: true,
      placeholder: "Groceries",
      wide: true,
    },
    {
      name: "auto_budget_type",
      label: "Limit",
      kind: "select",
      options: AUTO_BUDGET_TYPES,
      value: budget?.autoBudgetType ?? "none",
      wide: true,
    },
    {
      name: "auto_budget_amount",
      label: "Amount",
      kind: "amount",
      value: budget?.autoBudgetAmount,
      placeholder: "0.00",
      show: automatic,
    },
    {
      name: "auto_budget_period",
      label: "Every",
      kind: "select",
      options: AUTO_BUDGET_PERIODS.map((value) => ({
        value,
        label: {
          monthly: "Month",
          weekly: "Week",
          quarterly: "Quarter",
          "half-year": "Half year",
          yearly: "Year",
        }[value],
      })),
      value: budget?.autoBudgetPeriod ?? "monthly",
      hint: "Firefly sets the limit when a new period starts.",
      show: automatic,
    },
    {
      name: "auto_budget_currency_code",
      label: "Currency",
      kind: "select",
      options: currencies,
      value: budget?.currencyCode || undefined,
      show: (values) => automatic(values) && currencies.length > 1,
    },
    {
      name: "notes",
      label: "Notes",
      kind: "notes",
      value: budget?.notes,
      extra: true,
    },
    ...(budget
      ? [
          {
            name: "active",
            label: "In use",
            kind: "check" as const,
            value: budget.active,
            hint: "Untick to hide this budget and keep its history.",
          },
        ]
      : []),
  ];
  return (
    <EntityForm
      action={saveBudgetAction}
      hidden={budget ? { id: budget.id } : undefined}
      fields={fields}
      submit={budget ? "Save changes" : "Add budget"}
    />
  );
}

export function DeleteBudget({ id, name }: { id: string; name: string }) {
  return (
    <ActionButton
      action={deleteBudgetAction}
      fields={{ id }}
      label="Delete"
      title={`Delete ${name}?`}
      confirmLabel="Delete budget"
    >
      <p>
        Your transactions stay, but no longer belong to this budget. Its limits
        are removed. This cannot be undone.
      </p>
    </ActionButton>
  );
}

const START = { ok: false, message: "", errors: {} };

/** The month's limit, changed where it is shown: click, type, Enter. */
export function LimitEditor({
  budgetId,
  budgetName,
  limit,
  range,
  currency,
  decimalPlaces,
  hint,
}: {
  budgetId: string;
  budgetName: string;
  limit: { id: string; amount: string } | null;
  range: { start: string; end: string };
  currency: string;
  decimalPlaces: number;
  /** Shown while typing, for example last month's spending. */
  hint?: React.ReactNode;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function send(remove: boolean) {
    const form = new FormData();
    form.set("budget_id", budgetId);
    if (limit) form.set("limit_id", limit.id);
    form.set("start", range.start);
    form.set("end", range.end);
    form.set("amount", text);
    form.set("currency_code", currency);
    startTransition(async () => {
      const result = remove
        ? await deleteLimitAction(START, form)
        : await saveLimitAction(START, form);
      if (!result.ok) {
        setError(Object.values(result.errors)[0] ?? result.message);
        return;
      }
      toast(result.message);
      setEditing(false);
      router.refresh();
    });
  }

  if (!editing)
    return (
      <button
        className="k-chip k-above"
        type="button"
        data-empty={limit ? undefined : "true"}
        onClick={() => {
          setText(limit ? tidyAmount(limit.amount) : "");
          setError("");
          setEditing(true);
        }}
      >
        <span className="k-sr">
          {limit ? `Change the ${budgetName} limit of ` : `${budgetName}: `}
        </span>
        {limit ? (
          <MoneyDisplay
            amount={limit.amount}
            currency={currency}
            decimalPlaces={decimalPlaces}
          />
        ) : (
          "Set a limit"
        )}
        <Icon name={limit ? "pen" : "plus"} size={13} />
      </button>
    );
  return (
    <form
      className="k-limit k-above"
      onSubmit={(event) => {
        event.preventDefault();
        send(!text.trim() && limit !== null);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") setEditing(false);
      }}
    >
      <div className="k-actions">
        <input
          className="k-input"
          inputMode="decimal"
          autoComplete="off"
          autoFocus
          aria-label={`${budgetName} limit in ${currency}`}
          aria-invalid={error ? true : undefined}
          value={text}
          placeholder="0.00"
          onFocus={(event) => event.target.select()}
          onChange={(event) => setText(event.target.value)}
        />
        <button
          className="k-btn k-btn--primary k-btn--sm"
          type="submit"
          disabled={pending || (!text.trim() && !limit)}
        >
          {limit && !text.trim() ? "Remove" : "Save"}
        </button>
        <button
          className="k-btn k-btn--ghost k-btn--sm"
          type="button"
          onClick={() => setEditing(false)}
        >
          Cancel
        </button>
      </div>
      {error ? (
        <p className="k-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="k-hint">{hint}</p>
      ) : null}
    </form>
  );
}

export function CopyLimits({ period, from }: { period: string; from: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      className="k-btn k-btn--sm"
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const form = new FormData();
          form.set("period", period);
          const result = await copyLimitsAction(START, form);
          toast(result.message, { tone: result.ok ? "good" : "bad" });
          router.refresh();
        })
      }
    >
      <Icon name="repeat" size={16} />
      {pending ? "Copying…" : `Copy limits from ${from}`}
    </button>
  );
}
