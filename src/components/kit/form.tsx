"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useId,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { Icon } from "@/components/ui/icon";
import { tidyAmount } from "@/lib/finance/decimal";
import type { FormState } from "@/lib/forms";
import { Notice } from "./page";
import { ConfirmButton } from "./sheet";
import { toast } from "./toast";

export type FormAction = (
  previous: FormState,
  form: FormData,
) => Promise<FormState>;

type Values = Readonly<Record<string, string>>;

export interface FormField {
  name: string;
  label: string;
  kind?: "text" | "amount" | "whole" | "date" | "select" | "notes" | "check";
  value?: string | number | boolean | null;
  options?: readonly { value: string; label: string }[];
  hint?: string;
  required?: boolean;
  placeholder?: string;
  /** Existing names to choose from; anything else can still be typed. */
  suggestions?: readonly string[];
  show?: (values: Values) => boolean;
  /** Rarely needed: tucked away under "More options". */
  extra?: boolean;
  wide?: boolean;
}

const START: FormState = { ok: false, message: "", errors: {} };
const plain = (name: string) => name.replace(/[^a-z0-9]/gi, "").toLowerCase();

function initial({ kind, value, options }: FormField): string {
  if (kind === "check") return value ? "on" : "";
  if (value === null || value === undefined)
    return kind === "select" ? (options?.[0]?.value ?? "") : "";
  return kind === "amount" ? tidyAmount(String(value)) : String(value);
}

/** Lets a form close the sheet it sits in after saving. */
export const SheetClose = createContext<(() => void) | null>(null);

/**
 * One form for every kind of record. Typed values survive a failed save, and
 * errors appear at their field whether we or Firefly found them.
 */
export function EntityForm({
  action,
  hidden = {},
  fields,
  submit,
  children,
}: {
  action: FormAction;
  hidden?: Record<string, string>;
  fields: readonly FormField[];
  submit: string;
  children?: ReactNode;
}) {
  const uid = useId();
  const router = useRouter();
  const close = useContext(SheetClose);
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((field) => [field.name, initial(field)])),
  );
  const [state, setState] = useState(START);
  const [pending, startTransition] = useTransition();
  const shown = fields.filter((field) => field.show?.(values) ?? true);
  const main = shown.filter((field) => !field.extra);
  const extra = shown.filter((field) => field.extra);
  const errorFor = (field: FormField) =>
    Object.entries(state.errors).find(
      ([key]) => plain(key) === plain(field.name),
    )?.[1];
  const known = new Set(shown.map((field) => plain(field.name)));
  const loose = Object.entries(state.errors)
    .filter(([key]) => !known.has(plain(key)))
    .map(([, message]) => message);

  function save() {
    const data = new FormData();
    for (const [name, value] of Object.entries(hidden)) data.set(name, value);
    for (const field of shown)
      // An unticked box is sent as "off": missing means "not on this form".
      data.set(
        field.name,
        field.kind === "check"
          ? values[field.name]
            ? "on"
            : "off"
          : values[field.name],
      );
    startTransition(async () => {
      const result = await action(START, data);
      setState(result);
      if (result.ok) {
        toast(result.message || "Saved");
        close?.();
        if (result.href) router.push(result.href);
        router.refresh();
      } else
        requestAnimationFrame(() =>
          form.current
            ?.querySelector<HTMLElement>('[aria-invalid="true"]')
            ?.focus(),
        );
    });
  }

  const render = (field: FormField) => {
    const id = `${uid}-${field.name}`;
    const error = errorFor(field);
    const described =
      [error ? `${id}-error` : "", field.hint ? `${id}-hint` : ""]
        .filter(Boolean)
        .join(" ") || undefined;
    const shared = {
      id,
      name: field.name,
      "aria-invalid": error ? true : undefined,
      "aria-describedby": described,
      value: values[field.name],
      required: field.required,
      onChange: (
        event: React.ChangeEvent<
          HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
        >,
      ) =>
        setValues((current) => ({
          ...current,
          [field.name]: event.target.value,
        })),
    };
    const notes = (
      <>
        {error ? (
          <p className="k-error" id={`${id}-error`}>
            {error}
          </p>
        ) : null}
        {field.hint ? (
          <p className="k-hint" id={`${id}-hint`}>
            {field.hint}
          </p>
        ) : null}
      </>
    );
    if (field.kind === "check")
      return (
        <div className="k-field k-wide" key={field.name}>
          <label className="k-check">
            <input
              type="checkbox"
              name={field.name}
              checked={values[field.name] === "on"}
              aria-describedby={described}
              onChange={(event) =>
                setValues((current) => ({
                  ...current,
                  [field.name]: event.target.checked ? "on" : "",
                }))
              }
            />
            {field.label}
          </label>
          {notes}
        </div>
      );
    return (
      <div
        className={
          field.wide || field.kind === "notes" ? "k-field k-wide" : "k-field"
        }
        key={field.name}
      >
        <label htmlFor={id}>{field.label}</label>
        {field.kind === "select" ? (
          <select className="k-input" {...shared}>
            {field.options?.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ) : field.kind === "notes" ? (
          <textarea className="k-input" rows={3} {...shared} />
        ) : (
          <input
            className="k-input"
            type={field.kind === "date" ? "date" : "text"}
            inputMode={
              field.kind === "amount"
                ? "decimal"
                : field.kind === "whole"
                  ? "numeric"
                  : undefined
            }
            autoComplete="off"
            maxLength={field.kind ? undefined : 255}
            placeholder={field.placeholder}
            list={field.suggestions ? `${id}-list` : undefined}
            {...shared}
          />
        )}
        {field.suggestions ? (
          <datalist id={`${id}-list`}>
            {field.suggestions.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        ) : null}
        {notes}
      </div>
    );
  };

  return (
    <form
      ref={form}
      className="k-form"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      {!state.ok && state.message ? (
        <Notice tone="bad">
          {loose.length > 0 ? loose.join(" ") : state.message}
        </Notice>
      ) : null}
      <div className="k-row">{main.map(render)}</div>
      {children}
      {extra.length > 0 ? (
        <details
          className="k-details"
          open={extra.some((field) => errorFor(field)) || undefined}
        >
          <summary>
            More options <Icon name="down" size={15} />
          </summary>
          <div className="k-row">{extra.map(render)}</div>
        </details>
      ) : null}
      <div className="k-actions k-actions--end k-sheet__foot">
        {close ? (
          <button className="k-btn k-btn--ghost" type="button" onClick={close}>
            Cancel
          </button>
        ) : null}
        <button
          className="k-btn k-btn--primary"
          type="submit"
          disabled={pending}
        >
          {pending ? "Saving…" : submit}
        </button>
      </div>
    </form>
  );
}

/** Runs a one-shot action, after asking when it cannot be undone. */
export function ActionButton({
  action,
  fields,
  label,
  title,
  confirmLabel = label,
  icon = "trash",
  className,
  children,
}: {
  action: FormAction;
  fields: Record<string, string>;
  label: string;
  title: string;
  confirmLabel?: string;
  icon?: string;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <ConfirmButton
      label={label}
      title={title}
      confirmLabel={confirmLabel}
      icon={icon}
      className={className}
      onConfirm={async () => {
        const data = new FormData();
        for (const [name, value] of Object.entries(fields))
          data.set(name, value);
        const result = await action(START, data);
        toast(result.message, { tone: result.ok ? "good" : "bad" });
        if (result.href) router.push(result.href);
        router.refresh();
      }}
    >
      {children}
    </ConfirmButton>
  );
}
