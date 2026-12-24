"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ALL_NAV_LINKS } from "@/lib/nav";
import { Icon } from "@/components/ui/icon";
import { MoneyDisplay } from "@/components/kit/money";
import { categoryIcon } from "@/components/kit/page";
import type { FeedItem } from "@/features/transactions/feed";
import { friendlyDay } from "@/lib/period";

interface Found {
  transactions: FeedItem[];
  accounts: { id: string; name: string; type: string }[];
  categories: { id: string; name: string }[];
  budgets: { id: string; name: string }[];
}

interface Item {
  key: string;
  group: string;
  icon: string;
  label: string;
  hint?: React.ReactNode;
  end?: React.ReactNode;
  run: () => void;
}

const NOTHING: Found = {
  transactions: [],
  accounts: [],
  categories: [],
  budgets: [],
};

export interface PaletteAction {
  label: string;
  icon: string;
  keywords?: string;
  shortcut?: string;
  run: () => void;
}

export function CommandPalette({
  onClose,
  actions,
  assistant,
}: {
  onClose: () => void;
  actions: readonly PaletteAction[];
  assistant: boolean;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ query: string; found: Found }>({
    query: "",
    found: NOTHING,
  });
  const [active, setActive] = useState(0);
  const needle = query.trim();
  const today = new Intl.DateTimeFormat("en-CA").format(new Date());

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  useEffect(() => {
    if (needle.length < 2) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/find?q=${encodeURIComponent(needle)}`,
          { signal: abort.signal },
        );
        const found = response.ok
          ? ((await response.json()) as Found)
          : NOTHING;
        setResult({ query: needle, found });
      } catch {
        if (!abort.signal.aborted) setResult({ query: needle, found: NOTHING });
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [needle]);

  const go = (href: string) => () => {
    onClose();
    router.push(href);
  };
  const words = needle.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const matches = (text: string) =>
    words.every((word) => text.toLocaleLowerCase().includes(word));
  const searching = needle.length >= 2 && result.query !== needle;
  // Keep the previous results while typing so the list does not flicker.
  const found = needle.length >= 2 ? result.found : NOTHING;

  const items: Item[] = [
    ...actions
      .filter((action) => matches(`${action.label} ${action.keywords ?? ""}`))
      .map((action) => ({
        key: `action-${action.label}`,
        group: "Actions",
        icon: action.icon,
        label: action.label,
        end: action.shortcut ? <kbd>{action.shortcut}</kbd> : undefined,
        run: () => {
          onClose();
          action.run();
        },
      })),
    ...ALL_NAV_LINKS.filter(
      (link) =>
        (assistant || link.id !== "assistant") &&
        (needle
          ? matches(`${link.label} ${link.keywords ?? ""}`)
          : ["transactions", "budgets", "accounts", "insights"].includes(
              link.id,
            )),
    )
      .slice(0, 6)
      .map((link) => ({
        key: `page-${link.id}`,
        group: "Pages",
        icon: link.icon,
        label: link.label,
        hint: link.description,
        run: go(link.href),
      })),
    ...found.accounts.slice(0, 5).map((account) => ({
      key: `account-${account.id}`,
      group: "Accounts and payees",
      icon: /asset/i.test(account.type) ? "wallet" : "building",
      label: account.name,
      hint: account.type.replace(/ account$/i, ""),
      run: go(`/accounts/${account.id}`),
    })),
    ...found.categories.slice(0, 4).map((category) => ({
      key: `category-${category.id}`,
      group: "Categories and budgets",
      icon: categoryIcon(category.name),
      label: category.name,
      hint: "Category",
      run: go(`/categories/${category.id}`),
    })),
    ...found.budgets.slice(0, 3).map((budget) => ({
      key: `budget-${budget.id}`,
      group: "Categories and budgets",
      icon: "pie",
      label: budget.name,
      hint: "Budget",
      run: go(`/budgets/${budget.id}`),
    })),
    ...found.transactions.map((item) => ({
      key: `transaction-${item.id}`,
      group: "Transactions",
      icon: categoryIcon(item.category, "swap"),
      label: item.title,
      hint: `${friendlyDay(item.date, today)} · ${item.party}`,
      end: (
        <MoneyDisplay
          amount={item.amount}
          currency={item.currencyCode}
          decimalPlaces={item.decimalPlaces}
        />
      ),
      run: go(`/transactions/${item.id}`),
    })),
    ...(needle.length >= 2
      ? [
          {
            key: "all",
            group: "Transactions",
            icon: "search",
            label: `See all transactions matching “${needle}”`,
            run: go(`/transactions?q=${encodeURIComponent(needle)}&period=all`),
          },
        ]
      : []),
  ];
  const current = Math.min(active, items.length - 1);

  useEffect(() => {
    list.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [current]);

  return (
    <dialog
      ref={dialog}
      className="k-palette"
      aria-label="Search and commands"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="k-palette__field">
        <Icon name="search" size={20} />
        <input
          autoFocus
          role="combobox"
          aria-label="Search transactions, accounts and pages"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-activedescendant={
            current >= 0 ? `palette-${current}` : undefined
          }
          autoComplete="off"
          spellCheck={false}
          placeholder="Search transactions, accounts, pages…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const step = event.key === "ArrowDown" ? 1 : items.length - 1;
              setActive((current + step) % Math.max(1, items.length));
            } else if (event.key === "Enter") {
              event.preventDefault();
              items[current]?.run();
            }
          }}
        />
        <button
          className="k-btn k-btn--ghost k-btn--sm"
          type="button"
          onClick={onClose}
        >
          Close
        </button>
      </div>
      <div
        className="k-palette__list"
        id="palette-list"
        role="listbox"
        aria-label="Results"
        aria-busy={searching}
        ref={list}
      >
        {items.map((item, index) => (
          <div key={item.key} role="presentation">
            {item.group !== items[index - 1]?.group ? (
              <p className="k-palette__group" role="presentation">
                {item.group}
              </p>
            ) : null}
            <div
              id={`palette-${index}`}
              className="k-palette__item"
              role="option"
              aria-selected={index === current}
              onMouseMove={() => setActive(index)}
              onClick={item.run}
            >
              <Icon name={item.icon} size={18} />
              <span>
                <b>{item.label}</b>
                {item.hint ? <small>{item.hint}</small> : null}
              </span>
              {item.end}
            </div>
          </div>
        ))}
        {items.length === 0 ? (
          <p className="k-palette__group">
            {searching ? "Searching…" : "Nothing found."}
          </p>
        ) : null}
      </div>
    </dialog>
  );
}
