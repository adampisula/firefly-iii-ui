import { useState, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FONT, useColors } from "../theme";
import { Icon, type IconName } from "./icon";
import { Button, Press, Row, T, Tile } from "./kit";

export function Sheet({
  open,
  onClose,
  title,
  children,
  tall,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  tall?: boolean;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1, justifyContent: "flex-end" }}
      >
        <Pressable
          // Screen readers use the close button in the sheet.
          accessible={false}
          importantForAccessibility="no"
          onPress={onClose}
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: "rgba(0,0,0,0.5)",
          }}
        />
        <View
          accessibilityViewIsModal
          style={{
            backgroundColor: c.bg,
            borderTopLeftRadius: 26,
            borderTopRightRadius: 26,
            paddingTop: 16,
            maxHeight: "88%",
            ...(tall ? { height: "80%" } : {}),
          }}
        >
          <Row style={{ paddingHorizontal: 18, minHeight: 44 }}>
            <T
              accessibilityRole="header"
              size={20}
              weight="700"
              style={{ flex: 1 }}
            >
              {title}
            </T>
            <Press
              onPress={onClose}
              accessibilityLabel="Close"
              style={{
                width: 44,
                height: 44,
                alignItems: "center",
                justifyContent: "center",
                marginRight: -10,
              }}
            >
              <Icon name="close" color={c.ink} />
            </Press>
          </Row>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={{ flexShrink: 1 }}
            contentContainerStyle={{
              paddingHorizontal: 18,
              paddingTop: 8,
              paddingBottom: insets.bottom + 18,
              gap: 12,
            }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export interface Option {
  value: string;
  label: string;
  note?: string;
  icon?: IconName;
}

/** A list to choose from, with search as soon as it is long. */
export function Picker({
  open,
  onClose,
  title,
  options,
  value,
  onPick,
  create,
  empty,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  options: readonly Option[];
  value?: string;
  onPick: (value: string) => void;
  /** Lets someone use a name that is not in the list. */
  create?: (name: string) => string;
  empty?: string;
}) {
  const c = useColors();
  const [words, setWords] = useState("");
  const wanted = words.trim().toLowerCase();
  const found = options.filter((option) =>
    option.label.toLowerCase().includes(wanted),
  );
  const pick = (next: string) => {
    setWords("");
    onPick(next);
    onClose();
  };
  const searchable = Boolean(create) || options.length > 8;
  return (
    <Sheet
      open={open}
      onClose={() => {
        setWords("");
        onClose();
      }}
      title={title}
      tall={searchable}
    >
      {searchable ? (
        <SearchBox
          value={words}
          onChange={setWords}
          placeholder={create ? "Search or type a new name" : "Search"}
          autoFocus={Boolean(create)}
        />
      ) : null}
      <View>
        {create &&
        wanted &&
        !found.some((option) => option.label.toLowerCase() === wanted) ? (
          <Line
            option={{ value: "", label: create(words.trim()), icon: "plus" }}
            onPress={() => pick(words.trim())}
          />
        ) : null}
        {found.slice(0, 80).map((option) => (
          <Line
            key={option.value}
            option={option}
            on={option.value === value}
            onPress={() => pick(option.value)}
          />
        ))}
        {found.length > 80 ? (
          <T size={14} muted style={{ paddingVertical: 12 }}>
            {found.length - 80} more. Type a few letters to find them.
          </T>
        ) : null}
        {found.length === 0 && !(create && wanted) ? (
          <T muted style={{ paddingVertical: 16, color: c.muted }}>
            {empty ?? "Nothing found."}
          </T>
        ) : null}
      </View>
    </Sheet>
  );
}

function Line({
  option,
  on,
  onPress,
}: {
  option: Option;
  on?: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Press
      onPress={onPress}
      accessibilityState={{ selected: Boolean(on) }}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        minHeight: 54,
        paddingVertical: 6,
      }}
    >
      {option.icon ? <Tile icon={option.icon} tone={c.accent} /> : null}
      <View style={{ flex: 1 }}>
        <T weight="600">{option.label}</T>
        {option.note ? (
          <T size={14} muted>
            {option.note}
          </T>
        ) : null}
      </View>
      {on ? <Icon name="check" color={c.accent} /> : null}
    </Press>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoFocus?: boolean;
}) {
  const c = useColors();
  return (
    <Row
      style={{
        height: 50,
        paddingLeft: 16,
        borderRadius: 16,
        backgroundColor: c.card,
        gap: 10,
      }}
    >
      <Icon name="search" size={20} color={c.muted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={c.muted}
        autoFocus={autoFocus}
        autoCorrect={false}
        returnKeyType="search"
        maxFontSizeMultiplier={1.4}
        style={{
          flex: 1,
          height: "100%",
          padding: 0,
          fontFamily: FONT[500],
          fontSize: 16,
          color: c.ink,
        }}
      />
      {value ? (
        <Press
          onPress={() => onChange("")}
          accessibilityLabel="Clear search"
          style={{
            width: 44,
            height: 44,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="close" size={18} color={c.muted} />
        </Press>
      ) : null}
    </Row>
  );
}

/** Asks once before something that cannot be undone. */
export function Confirm({
  open,
  onClose,
  title,
  text,
  label,
  busy,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  text: string;
  label: string;
  busy?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <T muted>{text}</T>
      <Button label={label} kind="danger" busy={busy} onPress={onConfirm} />
      <Button label="Keep it" onPress={onClose} />
    </Sheet>
  );
}
