"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { ActionButton, EntityForm } from "@/components/kit/form";
import { Notice } from "@/components/kit/page";
import { toast } from "@/components/kit/toast";
import { Icon } from "@/components/ui/icon";
import {
  deleteRuleAction,
  deleteRuleGroupAction,
  saveRuleAction,
  saveRuleGroupAction,
  triggerRuleAction,
} from "./actions";
import {
  RULE_ACTIONS,
  RULE_MOMENTS,
  RULE_TRIGGERS,
  ruleChoice,
  type RuleChoice,
  type RuleDraft,
  type RuleGroupRecord,
  type RuleValueKind,
} from "./service";

/** Known names per kind of value, offered while typing. */
export type RuleNames = Partial<Record<RuleValueKind, readonly string[]>>;

const KINDS = [
  { value: "withdrawal", label: "Expense" },
  { value: "deposit", label: "Income" },
  { value: "transfer", label: "Transfer" },
];

interface Row {
  key: number;
  type: string;
  value: string;
  prohibited?: boolean;
  active: boolean;
  stopProcessing: boolean;
}

let nextKey = 1000;
const keyed = (row: Omit<Row, "key">): Row => ({ ...row, key: nextKey++ });

export function RuleEditor({
  id,
  initial,
  groups,
  names,
}: {
  id: string | null;
  initial: RuleDraft;
  groups: readonly RuleGroupRecord[];
  names: RuleNames;
}) {
  const uid = useId();
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [triggers, setTriggers] = useState(() =>
    initial.triggers.map((row, key) => ({ ...row, key })),
  );
  const [actions, setActions] = useState(() =>
    initial.actions.map((row, key) => ({ ...row, key })),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const set = (changes: Partial<RuleDraft>) =>
    setDraft((current) => ({ ...current, ...changes }));

  function save() {
    const strip = (rows: Row[]) =>
      rows.map(({ type, value, prohibited, active, stopProcessing }) => ({
        type,
        value,
        prohibited,
        active,
        stopProcessing,
      }));
    startTransition(async () => {
      const result = await saveRuleAction(id, {
        ...draft,
        triggers: strip(triggers),
        actions: strip(actions),
      });
      setErrors(result.errors);
      setMessage(result.ok ? "" : result.message);
      if (!result.ok) return;
      toast(result.message);
      if (result.href) router.push(result.href);
      router.refresh();
    });
  }

  const known = /^(title|triggers|actions|trigger|ruleGroupId)/;
  const loose = Object.entries(errors)
    .filter(([key]) => !known.test(key))
    .map(([, text]) => text);

  return (
    <form
      className="k-form"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      {message ? (
        <Notice tone="bad">
          {loose.length > 0 ? loose.join(" ") : message}
        </Notice>
      ) : null}
      <div className="k-field">
        <label htmlFor={`${uid}-title`}>Name</label>
        <input
          className="k-input"
          id={`${uid}-title`}
          value={draft.title}
          maxLength={100}
          required
          placeholder="Trains are transport"
          aria-invalid={errors.title ? true : undefined}
          onChange={(event) => set({ title: event.target.value })}
        />
        {errors.title ? <p className="k-error">{errors.title}</p> : null}
      </div>

      <fieldset className="k-rule">
        <legend>When</legend>
        <select
          className="k-input"
          aria-label="When the rule runs"
          value={draft.trigger}
          onChange={(event) => set({ trigger: event.target.value })}
        >
          {RULE_MOMENTS.map((moment) => (
            <option key={moment.value} value={moment.value}>
              {moment.label}
            </option>
          ))}
        </select>
      </fieldset>

      <Rows
        legend="And"
        prefix="triggers"
        rows={triggers}
        choices={RULE_TRIGGERS}
        names={names}
        errors={errors}
        negatable
        addLabel="Add condition"
        onChange={setTriggers}
      >
        {triggers.length > 1 ? (
          <div
            className="k-seg"
            role="group"
            aria-label="How conditions combine"
          >
            <button
              type="button"
              aria-pressed={draft.strict}
              onClick={() => set({ strict: true })}
            >
              All of these are true
            </button>
            <button
              type="button"
              aria-pressed={!draft.strict}
              onClick={() => set({ strict: false })}
            >
              Any of these is true
            </button>
          </div>
        ) : null}
      </Rows>

      <Rows
        legend="Then"
        prefix="actions"
        rows={actions}
        choices={RULE_ACTIONS}
        names={names}
        errors={errors}
        addLabel="Add another step"
        onChange={setActions}
      />

      <details className="k-details">
        <summary>
          More options <Icon name="down" size={15} />
        </summary>
        <div className="k-form">
          {groups.length > 0 ? (
            <div className="k-field">
              <label htmlFor={`${uid}-group`}>Group</label>
              <select
                className="k-input"
                id={`${uid}-group`}
                value={draft.ruleGroupId}
                onChange={(event) => set({ ruleGroupId: event.target.value })}
              >
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.title}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <label className="k-check">
            <input
              type="checkbox"
              checked={draft.stopProcessing}
              onChange={(event) =>
                set({ stopProcessing: event.target.checked })
              }
            />
            Skip later rules in this group once this one matched
          </label>
          <label className="k-check">
            <input
              type="checkbox"
              checked={draft.active}
              onChange={(event) => set({ active: event.target.checked })}
            />
            Turned on
          </label>
        </div>
      </details>

      <div className="k-actions k-actions--end">
        <button
          className="k-btn k-btn--primary"
          type="submit"
          disabled={pending}
        >
          {pending ? "Saving…" : id ? "Save changes" : "Add rule"}
        </button>
      </div>
    </form>
  );
}

function Rows({
  legend,
  prefix,
  rows,
  choices,
  names,
  errors,
  negatable = false,
  addLabel,
  onChange,
  children,
}: {
  legend: string;
  prefix: string;
  rows: Row[];
  choices: readonly RuleChoice[];
  names: RuleNames;
  errors: Record<string, string>;
  negatable?: boolean;
  addLabel: string;
  onChange: (rows: Row[]) => void;
  children?: React.ReactNode;
}) {
  const uid = useId();
  const patch = (key: number, changes: Partial<Row>) =>
    onChange(
      rows.map((row) => (row.key === key ? { ...row, ...changes } : row)),
    );
  return (
    <fieldset className="k-rule">
      <legend>{legend}</legend>
      {children}
      {rows.map((row, index) => {
        const choice = ruleChoice(choices, row.type);
        const listed = choices.includes(choice);
        const error =
          errors[`${prefix}.${index}.value`] ??
          errors[`${prefix}.${index}.type`];
        const options = names[choice.value] ?? [];
        const value = {
          className: "k-input",
          "aria-label": `${choice.label}: value`,
          "aria-invalid": error ? true : undefined,
          value: row.value,
        };
        return (
          <div className="k-rule__row" key={row.key}>
            <select
              className="k-input"
              aria-label={`${legend}, line ${index + 1}`}
              value={row.type}
              onChange={(event) => {
                const next = ruleChoice(choices, event.target.value);
                patch(row.key, {
                  type: event.target.value,
                  value:
                    next.value === choice.value
                      ? row.value
                      : next.value === "type"
                        ? "withdrawal"
                        : "",
                });
              }}
            >
              {listed ? null : <option value={row.type}>{choice.label}</option>}
              {choices.map((item) => (
                <option key={item.type} value={item.type}>
                  {item.label}
                </option>
              ))}
            </select>
            {choice.value === "none" ? (
              <span />
            ) : choice.value === "type" ? (
              <select
                {...value}
                onChange={(event) =>
                  patch(row.key, { value: event.target.value })
                }
              >
                {KINDS.map((kind) => (
                  <option key={kind.value} value={kind.value}>
                    {kind.label}
                  </option>
                ))}
              </select>
            ) : (
              <>
                <input
                  {...value}
                  type={choice.value === "date" ? "date" : "text"}
                  inputMode={choice.value === "amount" ? "decimal" : undefined}
                  autoComplete="off"
                  list={options.length > 0 ? `${uid}-${row.key}` : undefined}
                  onChange={(event) =>
                    patch(row.key, { value: event.target.value })
                  }
                />
                {options.length > 0 ? (
                  <datalist id={`${uid}-${row.key}`}>
                    {options.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                ) : null}
              </>
            )}
            {negatable ? (
              <label className="k-check k-rule__not">
                <input
                  type="checkbox"
                  checked={row.prohibited ?? false}
                  onChange={(event) =>
                    patch(row.key, { prohibited: event.target.checked })
                  }
                />
                Not
              </label>
            ) : null}
            <button
              className="k-btn k-btn--ghost k-btn--icon"
              type="button"
              aria-label={`Remove line ${index + 1}`}
              disabled={rows.length === 1}
              onClick={() =>
                onChange(rows.filter((item) => item.key !== row.key))
              }
            >
              <Icon name="close" size={16} />
            </button>
            {error ? <p className="k-error">{error}</p> : null}
          </div>
        );
      })}
      <div>
        <button
          className="k-btn k-btn--sm"
          type="button"
          onClick={() =>
            onChange([
              ...rows,
              keyed({
                type: choices[0].type,
                value: "",
                active: true,
                stopProcessing: false,
              }),
            ])
          }
        >
          <Icon name="plus" size={15} />
          {addLabel}
        </button>
      </div>
    </fieldset>
  );
}

export function DeleteRule({ id, title }: { id: string; title: string }) {
  return (
    <ActionButton
      action={deleteRuleAction}
      fields={{ id }}
      label="Delete"
      title={`Delete ${title}?`}
      confirmLabel="Delete rule"
    >
      <p>
        What the rule already changed stays as it is. New transactions are no
        longer sorted by it.
      </p>
    </ActionButton>
  );
}

export function ApplyRule({ id, count }: { id: string; count: number }) {
  return (
    <ActionButton
      action={triggerRuleAction}
      fields={{ id }}
      label="Apply now"
      title="Apply to existing transactions?"
      confirmLabel="Apply rule"
      icon="bolt"
      className="k-btn k-btn--sm"
    >
      <p>
        {count === 1
          ? "The matching transaction"
          : `All ${count} matching transactions`}{" "}
        will be changed as the rule says. There is no undo for this.
      </p>
    </ActionButton>
  );
}

export function RuleGroupForm({ group }: { group?: RuleGroupRecord }) {
  return (
    <EntityForm
      action={saveRuleGroupAction}
      hidden={
        group
          ? { id: group.id, description: group.description ?? "" }
          : undefined
      }
      fields={[
        { name: "title", label: "Name", value: group?.title, required: true },
        ...(group
          ? [
              {
                name: "active",
                label: "Rules in this group run",
                kind: "check" as const,
                value: group.active,
              },
            ]
          : []),
      ]}
      submit={group ? "Save changes" : "Add group"}
    />
  );
}

export function DeleteRuleGroup({ group }: { group: RuleGroupRecord }) {
  return (
    <ActionButton
      action={deleteRuleGroupAction}
      fields={{ id: group.id }}
      label="Delete"
      title={`Delete ${group.title}?`}
      confirmLabel="Delete group"
      className="k-btn k-btn--ghost k-btn--sm"
    >
      <p>The rules in this group are deleted too. This cannot be undone.</p>
    </ActionButton>
  );
}
