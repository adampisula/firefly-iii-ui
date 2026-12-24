"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Combobox } from "@/components/kit/combobox";
import { categoryIcon } from "@/components/kit/page";
import { ConfirmButton } from "@/components/kit/sheet";
import { toast } from "@/components/kit/toast";
import { Icon } from "@/components/ui/icon";
import { MoneyDisplay } from "@/components/kit/money";
import {
  deleteEntriesAction,
  restoreFieldsAction,
  setFieldsAction,
  type FieldValues,
} from "@/features/entry/actions";
import { addAmounts } from "@/lib/finance/decimal";
import { friendlyDay } from "@/lib/period";
import type { FeedItem } from "./feed";

function rowIcon(item: FeedItem): string {
  if (item.type === "transfer") return "swap";
  if (item.type === "opening balance") return "flag";
  if (item.type === "reconciliation") return "check";
  return categoryIcon(
    item.category,
    item.type === "deposit" ? "arrowDown" : "bag",
  );
}

/** What was spent that day, when it is one currency. */
function daySpent(items: readonly FeedItem[]) {
  const out = items.filter((item) => item.type === "withdrawal");
  const first = out[0];
  if (
    out.length < 2 ||
    out.some((item) => item.currencyCode !== first.currencyCode)
  )
    return null;
  return {
    amount: addAmounts(
      out.map((item) => item.amount),
      first.decimalPlaces,
    ),
    item: first,
  };
}

export function FeedList({
  items,
  today,
  categories = [],
  budgets = [],
  selectable = false,
  hideAccount = false,
  heading: Heading = "h3",
}: {
  items: readonly FeedItem[];
  today: string;
  categories?: readonly string[];
  budgets?: readonly { id: string; name: string }[];
  selectable?: boolean;
  hideAccount?: boolean;
  /** "h2" when the list has no title of its own. */
  heading?: "h2" | "h3";
}) {
  const router = useRouter();
  const [selection, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [editing, setEditing] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Rows that left the list (filtered, deleted) leave the selection too.
  const selected = items.filter((item) => selection.has(item.id));

  function apply(ids: string[], values: FieldValues, message: string) {
    setEditing(null);
    startTransition(async () => {
      const result = await setFieldsAction(ids, values);
      if (result.ok) setSelected(new Set());
      toast(result.ok ? message : result.message, {
        tone: result.ok ? "good" : "bad",
        action:
          result.previous.length > 0
            ? {
                label: "Undo",
                run: () =>
                  startTransition(async () => {
                    const undone = await restoreFieldsAction(result.previous);
                    toast(undone.message, {
                      tone: undone.ok ? "good" : "bad",
                    });
                    router.refresh();
                  }),
              }
            : undefined,
      });
      router.refresh();
    });
  }

  function toggle(id: string) {
    const next = new Set(selection);
    if (!next.delete(id)) next.add(id);
    setSelected(next);
  }

  const days: { date: string; items: FeedItem[] }[] = [];
  for (const item of items) {
    const last = days[days.length - 1];
    if (last?.date === item.date) last.items.push(item);
    else days.push({ date: item.date, items: [item] });
  }
  const options = categories.map((name) => ({ value: name, label: name }));

  return (
    <div aria-busy={pending}>
      {days.map((day, dayIndex) => {
        const spent = daySpent(day.items);
        return (
          <section key={`${day.date}-${dayIndex}`}>
            <div className="k-day">
              <Heading>{friendlyDay(day.date, today)}</Heading>
              {spent ? (
                <span className="k-num">
                  <span className="k-sr">Spent: </span>
                  <MoneyDisplay
                    amount={spent.amount}
                    currency={spent.item.currencyCode}
                    decimalPlaces={spent.item.decimalPlaces}
                  />
                </span>
              ) : null}
            </div>
            <ul className="k-list">
              {day.items.map((item) => {
                const needsCategory =
                  selectable &&
                  !item.category &&
                  item.splits === 1 &&
                  (item.type === "withdrawal" || item.type === "deposit");
                const sub = [
                  item.title === item.party ? "" : item.party,
                  hideAccount || item.type === "transfer" ? "" : item.account,
                  item.splits > 1 ? `${item.splits} parts` : "",
                ].filter(Boolean);
                return (
                  <li
                    key={item.id}
                    className="k-item"
                    data-selected={selection.has(item.id) || undefined}
                  >
                    {selectable ? (
                      <label className="k-ico k-above k-pick">
                        <input
                          type="checkbox"
                          checked={selection.has(item.id)}
                          onChange={() => toggle(item.id)}
                          aria-label={`Select ${item.title}`}
                        />
                        <Icon name={rowIcon(item)} size={19} />
                      </label>
                    ) : (
                      <span className="k-ico" aria-hidden="true">
                        <Icon name={rowIcon(item)} size={19} />
                      </span>
                    )}
                    <div className="k-item__main">
                      <Link
                        className="k-item__title"
                        href={`/transactions/${item.id}`}
                      >
                        {item.title}
                      </Link>
                      <div className="k-item__sub">
                        <span>{sub.join(" · ")}</span>
                      </div>
                    </div>
                    <div className="k-item__tag k-above">
                      {editing === item.id ? (
                        <CategoryPicker
                          id={`category-${item.id}`}
                          label={`Category for ${item.title}`}
                          options={options}
                          onCancel={() => setEditing(null)}
                          onChoose={(category) =>
                            apply(
                              [item.id],
                              { category },
                              `${item.title} is now in ${category}`,
                            )
                          }
                        />
                      ) : needsCategory ? (
                        <button
                          className="k-chip"
                          type="button"
                          data-empty="true"
                          disabled={pending}
                          onClick={() => setEditing(item.id)}
                        >
                          <Icon name="tag" size={14} />
                          Add category
                          <span className="k-sr"> to {item.title}</span>
                        </button>
                      ) : item.category && item.splits === 1 && selectable ? (
                        <button
                          className="k-chip"
                          type="button"
                          disabled={pending}
                          onClick={() => setEditing(item.id)}
                        >
                          <span className="k-sr">
                            Change category of {item.title}:{" "}
                          </span>
                          {item.category}
                        </button>
                      ) : item.category ? (
                        <span className="k-chip">{item.category}</span>
                      ) : null}
                    </div>
                    <div className="k-item__end k-num">
                      <span
                        className={
                          item.type === "deposit" ? "k-pos" : undefined
                        }
                      >
                        <MoneyDisplay
                          amount={item.amount}
                          currency={item.currencyCode}
                          decimalPlaces={item.decimalPlaces}
                          signed={item.type === "deposit"}
                        />
                      </span>
                      {item.foreign ? (
                        <small>
                          <MoneyDisplay
                            amount={item.foreign.amount}
                            currency={item.foreign.currencyCode}
                            decimalPlaces={item.foreign.decimalPlaces}
                          />
                        </small>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {selected.length > 0 ? (
        <div
          className="k-selection"
          role="region"
          aria-label="Selected transactions"
        >
          <strong aria-live="polite">{selected.length} selected</strong>
          {selected.length < items.length ? (
            <button
              className="k-btn k-btn--ghost k-btn--sm"
              type="button"
              onClick={() => setSelected(new Set(items.map((item) => item.id)))}
            >
              Select all {items.length}
            </button>
          ) : null}
          <div style={{ width: "11rem" }}>
            <CategoryPicker
              key={selected.length}
              id="bulk-category"
              label="Set category"
              options={options}
              up
              onChoose={(category) =>
                apply(
                  selected.map((item) => item.id),
                  { category },
                  `${selected.length} moved to ${category}`,
                )
              }
            />
          </div>
          {budgets.length > 0 ? (
            <select
              className="k-input"
              aria-label="Set budget"
              value=""
              disabled={pending}
              onChange={(event) => {
                const budget = budgets.find(
                  (entry) => entry.id === event.target.value,
                );
                const ids = selected
                  .filter((item) => item.type === "withdrawal")
                  .map((item) => item.id);
                if (budget && ids.length === 0)
                  toast("Only expenses can have a budget.", { tone: "bad" });
                else if (budget)
                  apply(
                    ids,
                    { budgetId: budget.id },
                    `${ids.length} now in the ${budget.name} budget`,
                  );
              }}
            >
              <option value="" disabled>
                Set budget
              </option>
              {budgets.map((budget) => (
                <option key={budget.id} value={budget.id}>
                  {budget.name}
                </option>
              ))}
            </select>
          ) : null}
          <ConfirmButton
            label="Delete"
            title={
              selected.length === 1
                ? "Delete this transaction?"
                : `Delete ${selected.length} transactions?`
            }
            confirmLabel="Delete"
            onConfirm={async () => {
              const result = await deleteEntriesAction(
                selected.map((item) => item.id),
              );
              toast(result.message, { tone: result.ok ? "good" : "bad" });
              setSelected(new Set());
              router.refresh();
            }}
          >
            Account balances will change. This cannot be undone.
          </ConfirmButton>
          <button
            className="k-btn k-btn--ghost k-btn--icon"
            type="button"
            aria-label="Clear selection"
            onClick={() => setSelected(new Set())}
          >
            <Icon name="close" size={17} />
          </button>
        </div>
      ) : null}
    </div>
  );
}

function CategoryPicker({
  id,
  label,
  options,
  onChoose,
  onCancel,
  up = false,
}: {
  id: string;
  label: string;
  options: readonly { value: string; label: string }[];
  onChoose: (category: string) => void;
  onCancel?: () => void;
  up?: boolean;
}) {
  const [text, setText] = useState("");
  return (
    <div
      className={up ? "k-pickcat k-pickcat--up" : "k-pickcat"}
      onBlur={onCancel}
    >
      <Combobox
        id={id}
        aria-label={label}
        value={text}
        placeholder={up ? label : "Type or choose"}
        allowNew
        autoFocus={!up}
        options={options}
        onChange={setText}
        onEscape={onCancel}
        onPick={(option) => onChoose(option.label)}
      />
    </div>
  );
}
