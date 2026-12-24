import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import { formatAmount, spokenAmount } from "../lib/money";
import { useSettings } from "../lib/settings";
import { FONT, useColors, type Weight } from "../theme";
import { Icon, type IconName } from "./icon";
import { goBack } from "../lib/go-back";

export function T({
  size = 16,
  weight = "400",
  color,
  muted,
  style,
  ...rest
}: Omit<TextProps, "style"> & {
  size?: number;
  weight?: `${Weight}`;
  color?: string;
  muted?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const c = useColors();
  return (
    <Text
      maxFontSizeMultiplier={size >= 28 ? 1.25 : 1.8}
      {...rest}
      style={[
        {
          fontFamily: FONT[Number(weight) as Weight],
          fontSize: size,
          lineHeight: Math.round(size * (size >= 24 ? 1.15 : 1.35)),
          letterSpacing: size >= 28 ? -0.6 : 0,
          fontVariant: ["tabular-nums"],
          color: color ?? (muted ? c.muted : c.ink),
        },
        style,
      ]}
    />
  );
}

export function Press({
  style,
  ...rest
}: Omit<PressableProps, "style"> & { style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      style={({ pressed }) => [
        style,
        { opacity: rest.disabled ? 0.45 : pressed ? 0.65 : 1 },
      ]}
    />
  );
}

export function Money({
  amount,
  code,
  places = 2,
  plus,
  short,
  always,
  ...rest
}: Omit<Parameters<typeof T>[0], "children"> & {
  amount: string;
  code: string;
  places?: number;
  plus?: boolean;
  short?: boolean;
  /** Shown even when amounts are hidden, for example while typing one. */
  always?: boolean;
}) {
  const { hideAmounts } = useSettings();
  if (hideAmounts && !always)
    return (
      <T {...rest} accessibilityLabel="Amount hidden">
        •••••
      </T>
    );
  return (
    <T {...rest} accessibilityLabel={spokenAmount(amount, code, places)}>
      {formatAmount(amount, code, places, { plus, short })}
    </T>
  );
}

/** Money inside a sentence, hidden when amounts are hidden. */
export function useMoneyText() {
  const { hideAmounts } = useSettings();
  return (amount: string, code: string, places = 2, short = false) =>
    hideAmounts ? "•••••" : formatAmount(amount, code, places, { short });
}

export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  return (
    <View
      style={[
        { backgroundColor: c.card, borderRadius: 20, padding: 16 },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Row({ children, style, ...rest }: ViewProps) {
  return (
    <View
      {...rest}
      style={[{ flexDirection: "row", alignItems: "center", gap: 12 }, style]}
    >
      {children}
    </View>
  );
}

export function Bar({
  ratio,
  tone,
  height = 6,
}: {
  ratio: number;
  tone?: string;
  height?: number;
}) {
  const c = useColors();
  return (
    <View
      style={{
        height,
        borderRadius: 99,
        backgroundColor: c.raised,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          width: `${Math.max(0, Math.min(ratio, 1)) * 100}%`,
          height: "100%",
          borderRadius: 99,
          backgroundColor: tone ?? c.accent,
        }}
      />
    </View>
  );
}

export function Button({
  label,
  onPress,
  kind = "plain",
  icon,
  busy,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: "primary" | "plain" | "danger" | "link";
  icon?: IconName;
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const color = {
    primary: c.on,
    plain: c.ink,
    danger: c.bad,
    link: c.accent,
  }[kind];
  return (
    <Press
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityState={{ busy, disabled }}
      style={[
        {
          minHeight: kind === "primary" ? 54 : 50,
          borderRadius: 17,
          paddingHorizontal: 18,
          paddingVertical: 8,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          backgroundColor:
            kind === "primary"
              ? c.accent
              : kind === "plain"
                ? c.raised
                : "transparent",
        },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={color} />
      ) : icon ? (
        <Icon name={icon} size={20} color={color} />
      ) : null}
      <T
        size={kind === "primary" ? 17 : 16}
        weight={kind === "primary" ? "700" : "600"}
        color={color}
        style={{ textAlign: "center", flexShrink: 1 }}
      >
        {label}
      </T>
    </Press>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  bare,
  color,
  style,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  bare?: boolean;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  return (
    <Press
      onPress={onPress}
      accessibilityLabel={label}
      style={[
        {
          width: 44,
          height: 44,
          borderRadius: 22,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: bare ? "transparent" : c.card,
        },
        style,
      ]}
    >
      <Icon name={icon} color={color ?? c.ink} />
    </Press>
  );
}

export function Chip({
  label,
  on,
  onPress,
}: {
  label: string;
  on?: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Press
      onPress={onPress}
      accessibilityState={{ selected: Boolean(on) }}
      style={{
        minHeight: 44,
        paddingHorizontal: 15,
        borderRadius: 99,
        justifyContent: "center",
        backgroundColor: on ? c.accent : c.card,
      }}
    >
      <T size={15} weight="600" color={on ? c.on : c.ink} numberOfLines={1}>
        {label}
      </T>
    </Press>
  );
}

export function Segments<K extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: K; label: string }[];
  value: K;
  onChange: (value: K) => void;
}) {
  const c = useColors();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        gap: 4,
        padding: 4,
        borderRadius: 16,
        backgroundColor: c.card,
      }}
    >
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Press
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(option.value)}
            style={{
              flex: 1,
              minHeight: 44,
              borderRadius: 12,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: on ? c.raised : "transparent",
            }}
          >
            <T size={15} weight="600" muted={!on} maxFontSizeMultiplier={1.3}>
              {option.label}
            </T>
          </Press>
        );
      })}
    </View>
  );
}

export function Head({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <Row style={{ minHeight: 48, gap: 8 }}>
      <T
        accessibilityRole="header"
        size={30}
        weight="700"
        numberOfLines={1}
        style={{ flex: 1 }}
      >
        {title}
      </T>
      {children}
    </Row>
  );
}

/** The bar of a screen one level down. */
export function SubHead({
  title,
  close,
  children,
}: {
  title: string;
  close?: boolean;
  children?: ReactNode;
}) {
  return (
    <Row style={{ minHeight: 48, gap: 0 }}>
      <View style={{ width: 72, marginLeft: -12 }}>
        <IconButton
          bare
          icon={close ? "close" : "back"}
          label={close ? "Close" : "Back"}
          onPress={goBack}
        />
      </View>
      <T
        accessibilityRole="header"
        size={18}
        weight="700"
        numberOfLines={1}
        style={{ flex: 1, textAlign: "center" }}
      >
        {title}
      </T>
      <View style={{ minWidth: 60, alignItems: "flex-end" }}>{children}</View>
    </Row>
  );
}

export function Section({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  const c = useColors();
  return (
    <Row style={{ minHeight: action ? 44 : 30, marginTop: 4 }}>
      <T accessibilityRole="header" size={17} weight="700" style={{ flex: 1 }}>
        {title}
      </T>
      {action && onAction ? (
        <Press
          onPress={onAction}
          accessibilityLabel={`${action}: ${title}`}
          style={{ minHeight: 44, justifyContent: "center", paddingLeft: 12 }}
        >
          <T size={15} weight="600" color={c.accent}>
            {action}
          </T>
        </Press>
      ) : null}
    </Row>
  );
}

export function Tile({ icon, tone }: { icon: IconName; tone?: string }) {
  const c = useColors();
  return (
    <View
      style={{
        width: 40,
        height: 40,
        borderRadius: 13,
        backgroundColor: c.raised,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon name={icon} size={20} color={tone ?? c.muted} />
    </View>
  );
}

/** One line in a list: picture, name with a note, and an amount or arrow. */
export function Item({
  icon,
  tone,
  title,
  note,
  warn,
  end,
  onPress,
  onLongPress,
  label,
  selected,
}: {
  icon?: IconName;
  tone?: string;
  title: string;
  note?: string;
  warn?: boolean;
  end?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  /** The whole line as one phrase for a screen reader. */
  label?: string;
  selected?: boolean;
}) {
  const c = useColors();
  const body = (
    <>
      {icon ? <Tile icon={icon} tone={tone} /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T weight="600" numberOfLines={1}>
          {title}
        </T>
        {note ? (
          <T size={14} color={warn ? c.warn : c.muted} numberOfLines={2}>
            {note}
          </T>
        ) : null}
      </View>
      {end}
    </>
  );
  const style: ViewStyle = {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    paddingVertical: 7,
    ...(selected
      ? {
          backgroundColor: c.wash,
          marginHorizontal: -10,
          paddingHorizontal: 10,
          borderRadius: 14,
        }
      : {}),
  };
  return onPress ? (
    <Press
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      style={style}
    >
      {body}
    </Press>
  ) : (
    <View style={style} accessible={Boolean(label)} accessibilityLabel={label}>
      {body}
    </View>
  );
}

/** A label with its value, in a list of facts. */
export function Fact({
  label,
  children,
  first,
  onPress,
}: {
  label: string;
  children: ReactNode;
  first?: boolean;
  onPress?: () => void;
}) {
  const c = useColors();
  const Box = onPress ? Press : View;
  return (
    <Box
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 16,
        minHeight: 48,
        paddingVertical: 8,
        borderTopWidth: first ? 0 : 1,
        borderColor: c.line,
      }}
    >
      <T size={15} muted>
        {label}
      </T>
      <View style={{ flex: 1, alignItems: "flex-end" }}>
        {typeof children === "string" ? (
          <T weight="600" style={{ textAlign: "right" }}>
            {children}
          </T>
        ) : (
          children
        )}
      </View>
      {onPress ? <Icon name="right" size={18} color={c.muted} /> : null}
    </Box>
  );
}

export function Empty({
  icon,
  title,
  text,
  children,
}: {
  icon: IconName;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  const c = useColors();
  return (
    <Card style={{ alignItems: "center", gap: 10, paddingVertical: 28 }}>
      <Tile icon={icon} tone={c.accent} />
      <T size={20} weight="700" style={{ textAlign: "center" }}>
        {title}
      </T>
      <T muted style={{ textAlign: "center" }}>
        {text}
      </T>
      {children ? (
        <View style={{ alignSelf: "stretch", gap: 10, marginTop: 8 }}>
          {children}
        </View>
      ) : null}
    </Card>
  );
}
