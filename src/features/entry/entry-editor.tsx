"use client";

import { useId, useRef, useState, useTransition } from "react";
import { Combobox } from "@/components/kit/combobox";
import { Notice } from "@/components/kit/page";
import { Icon } from "@/components/ui/icon";
import { MoneyDisplay } from "@/components/kit/money";
import { addDays } from "@/lib/period";
import {
  blankRow,
  entryTotal,
  parseAmount,
  type EntryDraft,
  type EntryErrors,
  type EntryOptions,
  type EntryRow,
  type EntryType,
} from "./draft";
import { saveEntryAction, type EntryResult } from "./actions";

const TYPES: readonly [EntryType, string][] = [
  ["withdrawal", "Expense"],
  ["deposit", "Income"],
  ["transfer", "Transfer"],
];

export function EntryEditor({
  options,
  initial,
  onSaved,
  onCancel,
  onDirty,
  allowAnother = false,
}: {
  options: EntryOptions;
  initial: EntryDraft;
  onSaved: (result: EntryResult, another: boolean) => void;
  onCancel: () => void;
  onDirty?: () => void;
  allowAnother?: boolean;
}) {
  const uid = useId();
  const editing = Boolean(initial.groupId);
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<EntryErrors>({});
  const [failure, setFailure] = useState<EntryResult | null>(null);
  const [applyRules, setApplyRules] = useState(!editing);
  const [pending, startTransition] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const [accountTouched, setAccountTouched] = useState(editing);

  const split = draft.rows.length > 1;
  const account = options.accounts.find((item) => item.id === draft.accountId);
  const places = account?.decimalPlaces ?? 2;
  const parties = draft.type === "deposit" ? options.payers : options.payees;
  const partyLabel = draft.type === "deposit" ? "From" : "Paid to";
  const first = draft.rows[0];
  const extras =
    draft.rows.some(
      (row) => row.tags || row.notes || row.billId || row.foreignAmount,
    ) ||
    (editing && !split && first.description !== first.payee);
  const [more, setMore] = useState(extras);

  function change(next: Partial<EntryDraft>) {
    setDraft((current) => ({ ...current, ...next }));
    onDirty?.();
  }

  function changeRow(index: number, next: Partial<EntryRow>) {
    setDraft((current) => ({
      ...current,
      rows: current.rows.map((row, position) =>
        position === index ? { ...row, ...next } : row,
      ),
    }));
    onDirty?.();
  }

  function chooseAccount(id: string) {
    setAccountTouched(true);
    const next = options.accounts.find((item) => item.id === id);
    change({
      accountId: id,
      ...(next && !editing ? { currencyCode: next.currencyCode } : {}),
    });
  }

  /** Repeats what was filled in last time for this payee. */
  async function recall(index: number, payee: string) {
    if (editing || draft.type === "transfer") return;
    const type = draft.type;
    const response = await fetch(
      `/api/entry/last?type=${type}&payee=${encodeURIComponent(payee)}`,
    ).catch(() => null);
    if (!response?.ok) return;
    const { last } = (await response.json()) as {
      last: null | {
        accountId: string;
        category: string;
        budgetId: string;
        billId: string;
        description: string;
      };
    };
    if (!last) return;
    setDraft((current) => {
      if (current.type !== type || current.rows[index]?.payee !== payee)
        return current;
      const known = options.accounts.find((item) => item.id === last.accountId);
      return {
        ...current,
        ...(known && !accountTouched && !split
          ? { accountId: known.id, currencyCode: known.currencyCode }
          : {}),
        rows: current.rows.map((row, position) =>
          position === index
            ? {
                ...row,
                category: row.category || last.category,
                budgetId: row.budgetId || last.budgetId,
                billId: row.billId || last.billId,
              }
            : row,
        ),
      };
    });
  }

  function submit(another: boolean, allowDuplicate = false) {
    startTransition(async () => {
      const result = await saveEntryAction(draft, {
        applyRules,
        allowDuplicate,
      }).catch(
        () =>
          ({
            ok: false,
            message:
              "The connection dropped, so the result is unknown. Check your transactions before saving again.",
          }) as EntryResult,
      );
      if (result.ok) {
        onSaved(result, another);
        return;
      }
      setFailure(result);
      setErrors(result.errors ?? {});
      if (result.errors) {
        if (
          Object.keys(result.errors).some((key) =>
            /foreign|bill|tags/.test(key),
          )
        )
          setMore(true);
        requestAnimationFrame(() =>
          form.current
            ?.querySelector<HTMLElement>('[aria-invalid="true"]')
            ?.focus(),
        );
      }
    });
  }

  const field = (key: string) => ({
    id: `${uid}-${key}`,
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": errors[key] ? `${uid}-${key}-error` : undefined,
  });
  const problem = (key: string) =>
    errors[key] ? (
      <p className="k-error" id={`${uid}-${key}-error`}>
        {errors[key]}
      </p>
    ) : null;

  const accountSelect = (
    key: "accountId" | "toAccountId",
    label: string,
    onChange: (id: string) => void,
  ) => (
    <div className="k-field">
      <label htmlFor={`${uid}-${key}`}>{label}</label>
      <select
        className="k-input"
        {...field(key)}
        value={draft[key]}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="" disabled>
          Choose an account
        </option>
        {options.accounts.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
            {item.currencyCode !== draft.currencyCode
              ? ` (${item.currencyCode})`
              : ""}
          </option>
        ))}
      </select>
      {problem(key)}
    </div>
  );

  const amountInput = (index: number, big: boolean) => (
    <div className="k-field">
      <label htmlFor={`${uid}-rows.${index}.amount`}>Amount</label>
      <div className={big ? "k-amount k-amount--big" : "k-amount"}>
        <input
          className="k-input"
          {...field(`rows.${index}.amount`)}
          inputMode="decimal"
          autoComplete="off"
          autoFocus={big && !editing}
          placeholder="0.00"
          value={draft.rows[index].amount}
          onChange={(event) => changeRow(index, { amount: event.target.value })}
          onBlur={(event) => {
            // "12.50+3" becomes 15.50 as soon as the field is left.
            if (!event.target.value.includes("+")) return;
            const sum = parseAmount(event.target.value);
            if (sum) changeRow(index, { amount: sum });
          }}
        />
        <span aria-hidden="true">{draft.currencyCode}</span>
      </div>
      {problem(`rows.${index}.amount`)}
    </div>
  );

  const payeeInput = (index: number) => (
    <div className="k-field">
      <label htmlFor={`${uid}-rows.${index}.payee`}>{partyLabel}</label>
      <Combobox
        id={`${uid}-rows.${index}.payee`}
        invalid={Boolean(errors[`rows.${index}.payee`])}
        value={draft.rows[index].payee}
        allowNew
        newLabel="New"
        placeholder={
          draft.type === "deposit"
            ? "Employer, friend, refund…"
            : "Shop, person, company…"
        }
        options={parties.map((party) => ({
          value: party.id,
          label: party.name,
        }))}
        onChange={(payee) => changeRow(index, { payee, payeeId: "" })}
        onPick={(option) => {
          changeRow(index, { payee: option.label, payeeId: option.value });
          if (option.value) void recall(index, option.label);
        }}
      />
      {problem(`rows.${index}.payee`)}
    </div>
  );

  const categoryInput = (index: number) => (
    <div className="k-field">
      <label htmlFor={`${uid}-rows.${index}.category`}>Category</label>
      <Combobox
        id={`${uid}-rows.${index}.category`}
        value={draft.rows[index].category}
        allowNew
        placeholder="None"
        options={options.categories.map((name) => ({
          value: name,
          label: name,
        }))}
        onChange={(category) => changeRow(index, { category })}
      />
      {problem(`rows.${index}.category`)}
    </div>
  );

  const pick = (
    index: number,
    key: "budgetId" | "billId",
    label: string,
    items: readonly { id: string; name: string }[],
  ) =>
    draft.type === "withdrawal" && items.length > 0 ? (
      <div className="k-field">
        <label htmlFor={`${uid}-rows.${index}.${key}`}>{label}</label>
        <select
          className="k-input"
          {...field(`rows.${index}.${key}`)}
          value={draft.rows[index][key]}
          onChange={(event) => changeRow(index, { [key]: event.target.value })}
        >
          <option value="">None</option>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </div>
    ) : null;

  const text = (
    index: number,
    key: "description" | "tags" | "notes",
    label: string,
    placeholder: string,
  ) => {
    const shared = {
      className: "k-input",
      id: `${uid}-rows.${index}.${key}`,
      placeholder,
      value: draft.rows[index][key],
      onChange: (
        event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
      ) => changeRow(index, { [key]: event.target.value }),
    };
    return (
      <div className="k-field">
        <label htmlFor={shared.id}>{label}</label>
        {key === "notes" ? (
          <textarea rows={2} {...shared} />
        ) : (
          <input
            autoComplete="off"
            list={key === "tags" ? `${uid}-tags` : undefined}
            {...shared}
          />
        )}
      </div>
    );
  };

  const details = (index: number) => (
    <>
      <div className="k-row">
        {split
          ? null
          : text(
              index,
              "description",
              "Description",
              draft.type === "transfer" ? "Transfer" : "Same as payee",
            )}
        {pick(index, "billId", "Subscription", options.bills)}
        {text(index, "tags", "Tags", "Separate with commas")}
      </div>
      {text(index, "notes", "Notes", "")}
      <div className="k-row">
        <div className="k-field">
          <label htmlFor={`${uid}-rows.${index}.foreignAmount`}>
            Amount in another currency
          </label>
          <input
            className="k-input"
            {...field(`rows.${index}.foreignAmount`)}
            inputMode="decimal"
            autoComplete="off"
            value={draft.rows[index].foreignAmount}
            onChange={(event) =>
              changeRow(index, { foreignAmount: event.target.value })
            }
          />
          {problem(`rows.${index}.foreignAmount`)}
        </div>
        <div className="k-field">
          <label htmlFor={`${uid}-rows.${index}.foreignCurrency`}>
            Other currency
          </label>
          <select
            className="k-input"
            id={`${uid}-rows.${index}.foreignCurrency`}
            value={draft.rows[index].foreignCurrency}
            onChange={(event) =>
              changeRow(index, { foreignCurrency: event.target.value })
            }
          >
            <option value="">None</option>
            {options.currencies
              .filter((currency) => currency.code !== draft.currencyCode)
              .map((currency) => (
                <option key={currency.code} value={currency.code}>
                  {currency.name} ({currency.code})
                </option>
              ))}
          </select>
        </div>
      </div>
    </>
  );

  const accounts =
    draft.type === "transfer" ? (
      <div className="k-row">
        {accountSelect("accountId", "From", chooseAccount)}
        {accountSelect("toAccountId", "To", (toAccountId) =>
          change({ toAccountId }),
        )}
      </div>
    ) : (
      accountSelect(
        "accountId",
        draft.type === "deposit" ? "Into account" : "From account",
        chooseAccount,
      )
    );

  const date = (
    <div className="k-field">
      <label htmlFor={`${uid}-date`}>Date</label>
      <div className="k-date">
        <input
          className="k-input"
          {...field("date")}
          type="date"
          value={draft.date}
          onChange={(event) => change({ date: event.target.value })}
        />
        {editing
          ? null
          : [
              [options.today, "Today"],
              [addDays(options.today, -1), "Yesterday"],
            ].map(([value, label]) => (
              <button
                key={label}
                className="k-chip"
                type="button"
                data-on={draft.date === value}
                aria-pressed={draft.date === value}
                onClick={() => change({ date: value })}
              >
                {label}
              </button>
            ))}
      </div>
      {problem("date")}
    </div>
  );

  return (
    <form
      ref={form}
      className="k-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          submit(false);
        }
      }}
    >
      {editing && split ? null : (
        <div className="k-seg" role="group" aria-label="Kind of transaction">
          {TYPES.map(([type, label]) => (
            <button
              key={type}
              type="button"
              aria-pressed={draft.type === type}
              onClick={() => {
                setErrors({});
                change({
                  type,
                  rows: draft.rows.map((row) => ({ ...row, payeeId: "" })),
                });
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {failure ? (
        <Notice
          tone={failure.duplicate ? "warn" : "bad"}
          action={
            failure.duplicate ? (
              <button
                className="k-btn k-btn--sm"
                type="button"
                disabled={pending}
                onClick={() => submit(false, true)}
              >
                Save anyway
              </button>
            ) : undefined
          }
        >
          {failure.message}
        </Notice>
      ) : null}

      {split ? (
        <>
          <div className="k-row">
            <div className="k-field">
              <label htmlFor={`${uid}-title`}>Name</label>
              <input
                className="k-input"
                {...field("title")}
                autoComplete="off"
                placeholder="Weekend shopping"
                value={draft.title}
                onChange={(event) => change({ title: event.target.value })}
              />
              {problem("title")}
            </div>
            {date}
          </div>
          {accounts}
          <ol className="k-splits">
            {draft.rows.map((row, index) => (
              <li key={row.journalId ?? `new-${index}`}>
                <div className="k-splits__head">
                  <strong>Part {index + 1}</strong>
                  <button
                    className="k-btn k-btn--ghost k-btn--sm"
                    type="button"
                    onClick={() =>
                      change({
                        rows: draft.rows.filter(
                          (_, position) => position !== index,
                        ),
                      })
                    }
                  >
                    Remove
                    <span className="k-sr"> part {index + 1}</span>
                  </button>
                </div>
                <div className="k-row">
                  {amountInput(index, false)}
                  {text(index, "description", "Description", "What was it?")}
                </div>
                <div className="k-row">
                  {draft.type === "transfer" ? null : payeeInput(index)}
                  {categoryInput(index)}
                  {pick(index, "budgetId", "Budget", options.budgets)}
                </div>
                {more ? details(index) : null}
              </li>
            ))}
          </ol>
        </>
      ) : (
        <>
          {amountInput(0, true)}
          {draft.type === "transfer" ? null : payeeInput(0)}
          {accounts}
          <div className="k-row">
            {categoryInput(0)}
            {pick(0, "budgetId", "Budget", options.budgets)}
          </div>
          {date}
          {more ? details(0) : null}
        </>
      )}

      <datalist id={`${uid}-tags`}>
        {options.tags.map((tag) => (
          <option key={tag} value={tag} />
        ))}
      </datalist>

      <div className="k-actions">
        <button
          className="k-btn k-btn--ghost k-btn--sm"
          type="button"
          aria-expanded={more}
          onClick={() => setMore(!more)}
        >
          <Icon name={more ? "up" : "down"} size={15} />
          {more ? "Fewer details" : "Notes, tags and more"}
        </button>
        <button
          className="k-btn k-btn--ghost k-btn--sm"
          type="button"
          onClick={() => {
            const last = draft.rows[draft.rows.length - 1];
            change({
              title: draft.title || last.payee || last.description,
              rows: [
                ...draft.rows,
                { ...blankRow(), payee: last.payee, payeeId: last.payeeId },
              ],
            });
          }}
        >
          <Icon name="plus" size={15} />
          {split ? "Add part" : "Split"}
        </button>
        {split ? (
          <span className="k-muted k-small" style={{ marginLeft: "auto" }}>
            Total{" "}
            <strong className="k-num" style={{ color: "var(--ink)" }}>
              <MoneyDisplay
                amount={entryTotal(draft.rows)}
                currency={draft.currencyCode}
                decimalPlaces={places}
              />
            </strong>
          </span>
        ) : null}
      </div>

      {more ? (
        <label className="k-check">
          <input
            type="checkbox"
            checked={applyRules}
            onChange={(event) => setApplyRules(event.target.checked)}
          />
          Run my rules after saving
        </label>
      ) : null}

      <div className="k-actions k-actions--end k-sheet__foot">
        <button className="k-btn k-btn--ghost" type="button" onClick={onCancel}>
          Cancel
        </button>
        {allowAnother ? (
          <button
            className="k-btn"
            type="button"
            disabled={pending}
            onClick={() => submit(true)}
          >
            Save and add another
          </button>
        ) : null}
        <button
          className="k-btn k-btn--primary"
          type="submit"
          disabled={pending}
        >
          {pending ? "Saving…" : editing ? "Save changes" : "Save"}
        </button>
      </div>
    </form>
  );
}
