"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/ui/icon";

const TYPES = [
  ["", "All"],
  ["withdrawal", "Expenses"],
  ["deposit", "Income"],
  ["transfer", "Transfers"],
] as const;

const FILTER_KEYS = ["q", "type", "category", "account", "budget", "tag"];

export function FeedFilterBar({
  categories,
  accounts,
  budgets,
  uncategorised,
}: {
  categories: readonly string[];
  accounts: readonly { id: string; name: string }[];
  budgets: readonly string[];
  uncategorised: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const urlQuery = params.get("q") ?? "";
  const [text, setText] = useState(urlQuery);
  const [seen, setSeen] = useState(urlQuery);
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Follow the URL when it changes elsewhere (back button, palette).
  if (seen !== urlQuery) {
    setSeen(urlQuery);
    setText(urlQuery);
  }
  useEffect(() => () => clearTimeout(timer.current), []);

  function update(changes: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    next.delete("page");
    for (const [key, value] of Object.entries(changes))
      if (value) next.set(key, value);
      else next.delete(key);
    const query = next.toString();
    startTransition(() =>
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      }),
    );
  }

  const value = (key: string) => params.get(key) ?? "";
  const tag = value("tag");
  const active = FILTER_KEYS.some((key) => value(key));
  const select = (
    key: string,
    label: string,
    options: readonly (readonly [string, string])[],
  ) => (
    <select
      className="k-input"
      aria-label={label}
      data-on={Boolean(value(key)) || undefined}
      value={value(key)}
      onChange={(event) => update({ [key]: event.target.value })}
    >
      <option value="">{label}</option>
      {options.map(([id, name]) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </select>
  );

  return (
    <div className="k-filters" aria-busy={pending}>
      <div className="k-toolbar">
        <div className="k-toolbar__search">
          <Icon name="search" size={18} />
          <input
            className="k-input"
            type="search"
            aria-label="Search transactions"
            placeholder="Payee, description or amount"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              clearTimeout(timer.current);
              const q = event.target.value.trim();
              timer.current = setTimeout(() => update({ q }), 300);
            }}
          />
        </div>
        <div className="k-seg" role="group" aria-label="Kind of transaction">
          {TYPES.map(([type, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={value("type") === type}
              onClick={() => update({ type })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="k-toolbar">
        {select("category", "Any category", [
          ["none", "Without a category"],
          ...categories.map((name) => [name, name] as const),
        ])}
        {select(
          "account",
          "Any account",
          accounts.map((account) => [account.id, account.name] as const),
        )}
        {budgets.length > 0
          ? select("budget", "Any budget", [
              ["none", "Without a budget"],
              ...budgets.map((name) => [name, name] as const),
            ])
          : null}
        {tag ? (
          <button
            className="k-chip"
            type="button"
            data-on="true"
            onClick={() => update({ tag: "" })}
          >
            Tag: {tag}
            <Icon name="close" size={14} />
            <span className="k-sr">Remove filter</span>
          </button>
        ) : null}
        {uncategorised > 0 && value("category") !== "none" ? (
          <button
            className="k-chip"
            type="button"
            data-empty="true"
            onClick={() => update({ category: "none", type: "" })}
          >
            {uncategorised} without a category
          </button>
        ) : null}
        {active ? (
          <button
            className="k-btn k-btn--ghost k-btn--sm"
            type="button"
            onClick={() => {
              clearTimeout(timer.current);
              setText("");
              update(Object.fromEntries(FILTER_KEYS.map((key) => [key, ""])));
            }}
          >
            Clear filters
          </button>
        ) : null}
      </div>
    </div>
  );
}
