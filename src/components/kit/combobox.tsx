"use client";

import { useEffect, useId, useRef, useState } from "react";

export interface ComboOption {
  value: string;
  label: string;
  hint?: string;
}

/**
 * Text input with suggestions. With `allowNew`, any typed text is a valid
 * value: Firefly creates missing categories, tags and payees on save.
 */
export function Combobox({
  id,
  value,
  onChange,
  onPick,
  options,
  allowNew = false,
  newLabel = "Create",
  placeholder,
  invalid,
  disabled,
  autoFocus,
  onEscape,
  loading,
  "aria-label": ariaLabel,
  "aria-describedby": describedBy,
}: {
  id: string;
  /** The visible text. */
  value: string;
  onChange: (text: string) => void;
  onPick?: (option: ComboOption) => void;
  options: readonly ComboOption[];
  allowNew?: boolean;
  newLabel?: string;
  placeholder?: string;
  invalid?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  onEscape?: () => void;
  loading?: boolean;
  "aria-label"?: string;
  "aria-describedby"?: string;
}) {
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Until something is typed, show every option rather than only the match.
  const [typed, setTyped] = useState(false);

  const needle = value.trim().toLocaleLowerCase();
  const matches = (
    typed && needle
      ? options
          .filter((option) => option.label.toLocaleLowerCase().includes(needle))
          .sort(
            (left, right) =>
              Number(right.label.toLocaleLowerCase().startsWith(needle)) -
              Number(left.label.toLocaleLowerCase().startsWith(needle)),
          )
      : options
  ).slice(0, 60);
  const isNew =
    allowNew &&
    typed &&
    needle !== "" &&
    !options.some((option) => option.label.toLocaleLowerCase() === needle);
  const items: ComboOption[] = isNew
    ? [...matches, { value: "", label: value.trim(), hint: newLabel }]
    : matches;
  const shown = open && (items.length > 0 || loading === true);

  useEffect(() => {
    listRef.current
      ?.querySelector('[data-active="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function choose(option: ComboOption) {
    onChange(option.label);
    onPick?.(option);
    setOpen(false);
    setTyped(false);
    setActive(-1);
  }

  return (
    <div className="k-combo">
      <input
        className="k-input"
        id={id}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={listId}
        aria-activedescendant={
          shown && active >= 0 ? `${listId}-${active}` : undefined
        }
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        autoComplete="off"
        autoFocus={autoFocus}
        disabled={disabled}
        placeholder={placeholder}
        value={value}
        onFocus={(event) => {
          event.target.select();
          setOpen(true);
        }}
        onClick={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          setTyped(false);
          setActive(-1);
        }}
        onChange={(event) => {
          onChange(event.target.value);
          setTyped(true);
          setOpen(true);
          setActive(event.target.value.trim() ? 0 : -1);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            const step = event.key === "ArrowDown" ? 1 : -1;
            setActive((index) =>
              Math.max(0, Math.min(items.length - 1, index + step)),
            );
          } else if (event.key === "Enter" && shown && items[active]) {
            event.preventDefault();
            choose(items[active]);
          } else if (event.key === "Tab" && shown && typed && items[active]) {
            choose(items[active]);
          } else if (event.key === "Escape") {
            if (shown && !onEscape) {
              event.preventDefault();
              event.stopPropagation();
              setOpen(false);
            } else onEscape?.();
          }
        }}
      />
      <ul
        ref={listRef}
        className="k-options"
        id={listId}
        role="listbox"
        aria-label="Suggestions"
        hidden={!shown}
      >
        {shown
          ? items.map((option, index) => (
              <li
                key={`${option.value}-${option.label}`}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                data-active={index === active}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(option)}
              >
                <span>{option.label}</span>
                {option.hint ? <small>{option.hint}</small> : null}
              </li>
            ))
          : null}
        {shown && items.length === 0 ? (
          <li role="option" aria-selected="false" aria-disabled="true">
            <span className="k-muted">Loading…</span>
          </li>
        ) : null}
      </ul>
    </div>
  );
}
