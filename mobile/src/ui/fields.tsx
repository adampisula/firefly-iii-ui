import { useState, type ReactNode } from "react";
import { Switch, TextInput, View, type TextInputProps } from "react-native";
import {
  friendlyDay,
  longDay,
  shiftPeriod,
  resolvePeriod,
} from "../../../src/lib/period.ts";
import { today } from "../lib/today";
import { FONT, useColors } from "../theme";
import { Icon } from "./icon";
import { Button, IconButton, Press, Row, T } from "./kit";
import { Picker, Sheet, type Option } from "./sheet";

function Frame({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <T size={15} weight="600">
        {label}
      </T>
      {children}
      {error ? (
        <T
          size={14}
          weight="600"
          color={c.bad}
          accessibilityLiveRegion="polite"
        >
          {error}
        </T>
      ) : hint ? (
        <T size={14} muted>
          {hint}
        </T>
      ) : null}
    </View>
  );
}

export function Field({
  label,
  error,
  hint,
  value,
  onChange,
  ...rest
}: Omit<TextInputProps, "onChange" | "style" | "value"> & {
  label: string;
  error?: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const c = useColors();
  return (
    <Frame label={label} error={error} hint={hint}>
      <TextInput
        {...rest}
        value={value}
        onChangeText={onChange}
        accessibilityLabel={error ? `${label}. ${error}` : label}
        placeholderTextColor={c.muted}
        maxFontSizeMultiplier={1.6}
        style={{
          minHeight: 52,
          paddingHorizontal: 16,
          paddingVertical: 12,
          borderRadius: 15,
          borderWidth: 1,
          borderColor: error ? c.bad : c.line,
          backgroundColor: c.card,
          color: c.ink,
          fontFamily: FONT[500],
          fontSize: 16,
          textAlignVertical: rest.multiline ? "top" : "center",
        }}
      />
    </Frame>
  );
}

export const AmountField = (props: Parameters<typeof Field>[0]) => (
  <Field inputMode="decimal" placeholder="0" {...props} />
);

/** Looks like a field, opens a list. */
export function Select({
  label,
  error,
  hint,
  value,
  options,
  onChange,
  placeholder = "Choose",
  create,
  text,
}: {
  label: string;
  error?: string;
  hint?: string;
  value: string;
  options: readonly Option[];
  onChange: (value: string) => void;
  placeholder?: string;
  create?: (name: string) => string;
  /** What to show when the value is not one of the options. */
  text?: string;
}) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const shown =
    options.find((option) => option.value === value)?.label ?? text ?? "";
  return (
    <Frame label={label} error={error} hint={hint}>
      <Press
        onPress={() => setOpen(true)}
        accessibilityLabel={`${label}, ${shown || placeholder}`}
        style={{
          minHeight: 52,
          paddingHorizontal: 16,
          borderRadius: 15,
          borderWidth: 1,
          borderColor: error ? c.bad : c.line,
          backgroundColor: c.card,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
        }}
      >
        <T weight="500" muted={!shown} style={{ flex: 1 }} numberOfLines={1}>
          {shown || placeholder}
        </T>
        <Icon name="down" size={18} color={c.muted} />
      </Press>
      <Picker
        open={open}
        onClose={() => setOpen(false)}
        title={label}
        options={options}
        value={value}
        onPick={onChange}
        create={create}
      />
    </Frame>
  );
}

const WEEK = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export function Calendar({
  value,
  onPick,
}: {
  value: string;
  onPick: (value: string) => void;
}) {
  const c = useColors();
  const now = today();
  const [month, setMonth] = useState(() =>
    resolvePeriod((value || now).slice(0, 7), now),
  );
  const lead = (new Date(`${month.start}T00:00:00Z`).getUTCDay() + 6) % 7;
  const days = Number(month.end.slice(8));
  const step = (by: number) => {
    const next = shiftPeriod(month, by, now);
    if (next) setMonth(next);
  };
  return (
    <View style={{ gap: 8 }}>
      <Row>
        <IconButton icon="back" label="Month before" onPress={() => step(-1)} />
        <T weight="700" size={17} style={{ flex: 1, textAlign: "center" }}>
          {month.label}
        </T>
        <IconButton icon="right" label="Month after" onPress={() => step(1)} />
      </Row>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {WEEK.map((name) => (
          <View
            key={name}
            style={{
              width: "14.28%",
              alignItems: "center",
              paddingVertical: 6,
            }}
          >
            <T size={13} muted maxFontSizeMultiplier={1.2}>
              {name}
            </T>
          </View>
        ))}
        {Array.from({ length: lead }, (_, index) => (
          <View key={`gap${index}`} style={{ width: "14.28%" }} />
        ))}
        {Array.from({ length: days }, (_, index) => {
          const day = `${month.key}-${String(index + 1).padStart(2, "0")}`;
          const on = day === value;
          return (
            <Press
              key={day}
              onPress={() => onPick(day)}
              accessibilityLabel={longDay(day)}
              accessibilityState={{ selected: on }}
              style={{
                width: "14.28%",
                height: 46,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 14,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: on ? c.accent : "transparent",
                  borderWidth: day === now && !on ? 1.5 : 0,
                  borderColor: c.accent,
                }}
              >
                <T
                  weight={on ? "700" : "500"}
                  color={on ? c.on : c.ink}
                  maxFontSizeMultiplier={1.2}
                >
                  {index + 1}
                </T>
              </View>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

export function DateSheet({
  open,
  onClose,
  title,
  value,
  onPick,
  clear,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  value: string;
  onPick: (value: string) => void;
  clear?: string;
}) {
  const pick = (day: string) => {
    onPick(day);
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <Calendar key={value} value={value} onPick={pick} />
      {clear ? (
        <Button label={clear} onPress={() => pick("")} />
      ) : (
        <Button label="Today" onPress={() => pick(today())} />
      )}
    </Sheet>
  );
}

export function DateField({
  label,
  value,
  onChange,
  error,
  clear,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** Text of the button that removes the date; without it one is needed. */
  clear?: string;
}) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const shown = value ? friendlyDay(value, today()) : "No date";
  return (
    <Frame label={label} error={error}>
      <Press
        onPress={() => setOpen(true)}
        accessibilityLabel={`${label}, ${shown}`}
        style={{
          minHeight: 52,
          paddingHorizontal: 16,
          borderRadius: 15,
          borderWidth: 1,
          borderColor: error ? c.bad : c.line,
          backgroundColor: c.card,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
        }}
      >
        <T weight="500" muted={!value} style={{ flex: 1 }}>
          {shown}
        </T>
        <Icon name="cal" size={20} color={c.muted} />
      </Press>
      <DateSheet
        open={open}
        onClose={() => setOpen(false)}
        title={label}
        value={value}
        onPick={onChange}
        clear={clear}
      />
    </Frame>
  );
}

export function Toggle({
  label,
  note,
  value,
  onChange,
}: {
  label: string;
  note?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const c = useColors();
  return (
    // The whole row is one switch, for fingers and for screen readers.
    <Press
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={note ? `${label}. ${note}` : label}
      onPress={() => onChange(!value)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        minHeight: 56,
        paddingVertical: 6,
        gap: 12,
      }}
    >
      <View style={{ flex: 1 }}>
        <T weight="600">{label}</T>
        {note ? (
          <T size={14} muted>
            {note}
          </T>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        trackColor={{ true: c.accent, false: c.line }}
        thumbColor={value ? "#ffffff" : c.muted}
      />
    </Press>
  );
}
