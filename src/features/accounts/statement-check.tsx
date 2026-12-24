"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Empty, Notice } from "@/components/kit/page";
import { toast } from "@/components/kit/toast";
import { MoneyDisplay } from "@/components/kit/money";
import { parseAmount } from "@/features/entry/draft";
import type { FeedItem } from "@/features/transactions/feed";
import { reconcileAction } from "@/features/transactions/detail-actions";
import { addAmounts, negate } from "@/lib/finance/decimal";
import { friendlyDay } from "@/lib/period";
import { amountInAccount, clearedBalance } from "./statement";

export function StatementCheck({
  accountId,
  date,
  today,
  balance,
  currency,
  decimalPlaces,
  items,
}: {
  accountId: string;
  date: string;
  today: string;
  /** Balance on the statement date with every transaction counted. */
  balance: string;
  currency: string;
  decimalPlaces: number;
  items: readonly FeedItem[];
}) {
  const router = useRouter();
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [typed, setTyped] = useState("");
  const [pending, startTransition] = useTransition();
  const money = (amount: string) => (
    <MoneyDisplay
      amount={amount}
      currency={currency}
      decimalPlaces={decimalPlaces}
    />
  );
  const negative = /^\s*[-−]/.test(typed);
  const parsed = parseAmount(typed.replace(/^\s*[-−]/, ""));
  const statement = parsed === null ? null : negative ? negate(parsed) : parsed;
  const counted = clearedBalance(
    balance,
    items
      .filter((item) => !ticked.has(item.id))
      .map((item) => amountInAccount(item, currency)),
    decimalPlaces,
  );
  const difference =
    statement === null
      ? null
      : addAmounts([statement, negate(counted)], decimalPlaces);
  const matches = difference !== null && !/[1-9]/.test(difference);
  const all = items.length > 0 && ticked.size === items.length;

  return (
    <div className="k-form">
      <section className="k-card">
        <div className="k-row">
          <div className="k-field">
            <label htmlFor="statement-date">Statement date</label>
            <input
              className="k-input"
              id="statement-date"
              type="date"
              max={today}
              defaultValue={date}
              onChange={(event) => {
                if (event.target.value)
                  startTransition(() =>
                    router.replace(
                      `/accounts/${accountId}/reconcile?date=${event.target.value}`,
                    ),
                  );
              }}
            />
          </div>
          <div className="k-field">
            <label htmlFor="statement-balance">Balance on the statement</label>
            <input
              className="k-input"
              id="statement-balance"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={typed}
              aria-invalid={
                typed.trim() && statement === null ? true : undefined
              }
              onChange={(event) => setTyped(event.target.value)}
            />
          </div>
        </div>
        <dl className="k-sum k-sum--row" aria-live="polite">
          <div>
            <dt>Ticked so far adds up to</dt>
            <dd className="k-num">{money(counted)}</dd>
          </div>
          <div>
            <dt>Difference</dt>
            <dd
              className={`k-num ${difference === null ? "k-muted" : matches ? "k-pos" : "k-neg"}`}
            >
              {difference === null ? "–" : matches ? "None" : money(difference)}
            </dd>
          </div>
        </dl>
      </section>

      <section className="k-card k-card--flush">
        <div className="k-card__head">
          <h2>Not checked yet</h2>
          {items.length > 0 ? (
            <button
              className="k-btn k-btn--ghost k-btn--sm"
              type="button"
              onClick={() =>
                setTicked(
                  all ? new Set() : new Set(items.map((item) => item.id)),
                )
              }
            >
              {all ? "Untick all" : "Tick all"}
            </button>
          ) : null}
        </div>
        {items.length === 0 ? (
          <Empty icon="check" title="All checked">
            Every transaction up to this date was compared with a statement.
          </Empty>
        ) : (
          <ul className="k-list">
            {items.map((item) => (
              <li key={item.id}>
                <label className="k-item k-item--tick">
                  <input
                    className="k-tick"
                    type="checkbox"
                    checked={ticked.has(item.id)}
                    onChange={() => {
                      const next = new Set(ticked);
                      if (!next.delete(item.id)) next.add(item.id);
                      setTicked(next);
                    }}
                  />
                  <span className="k-item__main">
                    <strong>{item.title}</strong>
                    <span className="k-item__sub">
                      <span>{friendlyDay(item.date, today)}</span>
                    </span>
                  </span>
                  <span className="k-item__end k-num">
                    {money(amountInAccount(item, currency))}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      {difference !== null && !matches && all ? (
        <Notice tone="warn">
          Everything is ticked and there is still a difference. A transaction is
          probably missing, doubled or has a wrong amount.
        </Notice>
      ) : null}

      {items.length > 0 ? (
        <div className="k-actions k-actions--end k-sticky">
          <span className="k-muted k-small">
            {ticked.size} of {items.length} ticked
            {difference !== null && !matches ? (
              <>
                {" · "}
                {money(difference)} apart
              </>
            ) : null}
          </span>
          <button
            className="k-btn k-btn--primary"
            type="button"
            disabled={pending || ticked.size === 0 || !matches}
            title={
              matches ? undefined : "Available once the difference is zero"
            }
            onClick={() =>
              startTransition(async () => {
                const result = await reconcileAction([...ticked]);
                toast(result.message, { tone: result.ok ? "good" : "bad" });
                if (result.ok) router.push(`/accounts/${accountId}`);
                else router.refresh();
              })
            }
          >
            {pending ? "Saving…" : "Mark as checked"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
