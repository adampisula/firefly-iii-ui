import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import { Image, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  blankRow,
  entryPayload,
  parseAmount,
  validateEntry,
  type EntryDraft,
  type EntryErrors,
  type EntryOptions,
  type EntryRow,
  type EntryType,
} from "../../../src/features/entry/draft.ts";
import { lastEntry } from "../../../src/features/entry/last.ts";
import {
  duplicateOf,
  fieldErrors,
  storeEntry,
} from "../../../src/features/entry/writes.ts";
import { mapSingleGroup } from "../../../src/features/transactions/service.ts";
import { friendlyDay } from "../../../src/lib/period.ts";
import { ApiClientError, explain, isOffline } from "@/lib/api";
import { api } from "@/lib/client";
import { pressKey, type Key } from "@/lib/keypad";
import { decimalMark, formatAmount } from "@/lib/money";
import { keepForLater } from "@/lib/outbox";
import { queryClient } from "@/lib/query";
import {
  choosePhoto,
  sendReceipt,
  setReceipt,
  useReceipt,
  type Receipt,
} from "@/lib/receipt";
import { today } from "@/lib/today";
import { useColors } from "@/theme";
import { AmountField, DateSheet, Field, Select } from "@/ui/fields";
import { Icon, iconFor, type IconName } from "@/ui/icon";
import { Button, Card, Chip, Press, Row, SubHead, T } from "@/ui/kit";
import { Picker, Sheet } from "@/ui/sheet";
import { toast } from "@/ui/toast";
import { goBack } from "@/lib/go-back";

export const LAST_ACCOUNT = "last-account";

const KINDS: readonly { value: EntryType; label: string }[] = [
  { value: "withdrawal", label: "Expense" },
  { value: "deposit", label: "Income" },
  { value: "transfer", label: "Transfer" },
];
const KEYS: readonly Key[] = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  ".",
  "0",
  "del",
];

type Open =
  | ""
  | "payee"
  | "account"
  | "to"
  | "date"
  | "category"
  | "more"
  | "photo"
  | "same";

export function Entry({
  start,
  options,
  touched = false,
}: {
  start: EntryDraft;
  options: EntryOptions;
  /** Someone already chose the account, so a payee must not change it. */
  touched?: boolean;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(start);
  const [at, setAt] = useState(0);
  const [errors, setErrors] = useState<EntryErrors>({});
  const [open, setOpen] = useState<Open>("");
  const [busy, setBusy] = useState(false);
  const [usual, setUsual] = useState("");
  const chosen = useRef({ account: touched, category: false });
  const receipt = useReceipt();
  const editing = Boolean(draft.groupId);
  const row = draft.rows[at];
  const split = draft.rows.length > 1;
  const account = options.accounts.find((item) => item.id === draft.accountId);
  const target = options.accounts.find((item) => item.id === draft.toAccountId);
  const code = draft.currencyCode || account?.currencyCode || "EUR";
  const places = account?.decimalPlaces ?? 2;
  const spent = draft.type === "withdrawal";
  const transfer = draft.type === "transfer";
  const people = spent ? options.payees : options.payers;

  useEffect(() => () => setReceipt(null), []);

  const change = (patch: Partial<EntryDraft>) => {
    setErrors({});
    setDraft((now) => ({ ...now, ...patch }));
  };
  const changeRow = (
    patch: Partial<EntryRow> | ((row: EntryRow) => Partial<EntryRow>),
  ) => {
    setErrors({});
    setDraft((now) => ({
      ...now,
      rows: now.rows.map((item, index) =>
        index === at
          ? { ...item, ...(typeof patch === "function" ? patch(item) : patch) }
          : item,
      ),
    }));
  };

  const choosePayee = (picked: string) => {
    const known = people.find((item) => `id:${item.id}` === picked);
    const name = known?.name ?? picked;
    changeRow({ payee: name, payeeId: known?.id ?? "" });
    if (editing || !known) return;
    // Best effort: without a connection the choice is simply left to the user.
    lastEntry(api(), name, !spent)
      .then((last) => {
        if (!last) return;
        setUsual(last.category);
        setDraft((now) => ({
          ...now,
          ...(!chosen.current.account &&
          options.accounts.some((item) => item.id === last.accountId)
            ? {
                accountId: last.accountId,
                currencyCode:
                  options.accounts.find((item) => item.id === last.accountId)
                    ?.currencyCode ?? now.currencyCode,
              }
            : {}),
          rows: now.rows.map((item, index) =>
            index === at && item.payee === name
              ? {
                  ...item,
                  category: chosen.current.category
                    ? item.category
                    : last.category,
                  budgetId: item.budgetId || (spent ? last.budgetId : ""),
                  billId: item.billId || (spent ? last.billId : ""),
                  description: item.description || last.description,
                }
              : item,
          ),
        }));
      })
      .catch(() => undefined);
  };

  const save = async (allowDuplicate = false) => {
    const problems = validateEntry(draft);
    if (Object.keys(problems).length > 0) {
      setErrors(problems);
      const part = /^rows\.(\d+)/.exec(Object.keys(problems)[0]);
      if (part) setAt(Number(part[1]));
      toast(Object.values(problems)[0], { bad: true });
      return;
    }
    setBusy(true);
    setOpen("");
    try {
      const response = draft.groupId
        ? await api().request("transactions.update", {
            pathParameters: { transactionGroup: draft.groupId },
            body: entryPayload(draft, {
              applyRules: false,
              rejectDuplicates: false,
            }),
          })
        : await storeEntry(api(), draft, { applyRules: true, allowDuplicate });
      const group = mapSingleGroup(response.data);
      void AsyncStorage.setItem(LAST_ACCOUNT, draft.accountId);
      let photo = "";
      if (receipt && group)
        await sendReceipt(api(), group.journals[0].journalId, receipt).catch(
          (error: unknown) => {
            photo = `, but the photo was not sent. ${explain(error)}`;
          },
        );
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => undefined);
      toast(
        `${editing ? "Changes saved" : "Saved"}${photo}`,
        editing || !group
          ? {}
          : {
              action: {
                label: "Undo",
                run: () => {
                  api()
                    .request("transactions.delete", {
                      pathParameters: { transactionGroup: group.id },
                    })
                    .then(() => toast("Undone"))
                    .catch((error: unknown) =>
                      toast(`Not undone. ${explain(error)}`, { bad: true }),
                    )
                    .finally(() => void queryClient.invalidateQueries());
                },
              },
            },
      );
      void queryClient.invalidateQueries();
      goBack();
    } catch (error) {
      if (isOffline(error) && !editing) {
        await keepForLater(draft, code, places);
        toast(
          receipt
            ? "No connection. Kept on this phone, without the photo."
            : "No connection. Kept on this phone under Today.",
        );
        goBack();
        return;
      }
      if (duplicateOf(error) !== null) {
        setOpen("same");
        return;
      }
      if (error instanceof ApiClientError && error.status === 422)
        setErrors(fieldErrors(error));
      toast(
        isOffline(error)
          ? `${explain(error)} Check whether it was saved before trying again.`
          : explain(error),
        { bad: true },
      );
    } finally {
      setBusy(false);
    }
  };

  const typed = row.amount || "0";
  const shown = formatTyped(typed, code, places);
  const categories = [
    ...new Set([row.category, usual, ...options.categories].filter(Boolean)),
  ].slice(0, 12);
  const problem = Object.entries(errors).find(([key]) =>
    key.startsWith(`rows.${at}`),
  )?.[1];

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: c.bg,
        paddingTop: insets.top + 4,
        paddingBottom: insets.bottom + 12,
        width: "100%",
        maxWidth: 560,
        alignSelf: "center",
      }}
    >
      <View style={{ paddingHorizontal: 18 }}>
        <SubHead title={editing ? "Edit transaction" : "New transaction"} close>
          <Press
            onPress={() => setOpen("photo")}
            accessibilityLabel={
              receipt ? "Photo added. Change it" : "Attach a photo"
            }
            style={{
              width: 44,
              height: 44,
              alignItems: "center",
              justifyContent: "center",
              marginRight: -8,
              borderRadius: 14,
              backgroundColor: receipt ? c.accent : "transparent",
            }}
          >
            <Icon name="clip" color={receipt ? c.on : c.ink} />
          </Press>
        </SubHead>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: 18,
          gap: 10,
          paddingBottom: 10,
          flexGrow: 1,
          justifyContent: "center",
        }}
      >
        {editing ? null : (
          <Row style={{ justifyContent: "center", gap: 8 }}>
            {KINDS.map((kind) => (
              <Chip
                key={kind.value}
                label={kind.label}
                on={draft.type === kind.value}
                onPress={() => {
                  change({
                    type: kind.value,
                    rows: draft.rows.map((item) => ({
                      ...item,
                      payee: "",
                      payeeId: "",
                    })),
                  });
                }}
              />
            ))}
          </Row>
        )}
        <T
          size={58}
          weight="700"
          numberOfLines={1}
          adjustsFontSizeToFit
          accessibilityLabel={`Amount ${shown}`}
          accessibilityLiveRegion="polite"
          color={
            errors[`rows.${at}.amount`] ? c.bad : row.amount ? c.ink : c.muted
          }
          style={{ textAlign: "center" }}
        >
          {shown}
        </T>
        {problem ? (
          <T weight="600" color={c.bad} style={{ textAlign: "center" }}>
            {problem}
          </T>
        ) : null}
        {split ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={{
              gap: 8,
              minWidth: "100%",
              justifyContent: "center",
            }}
          >
            {draft.rows.map((item, index) => (
              <Chip
                key={item.journalId ?? `part${index}`}
                label={`${index + 1}: ${item.category || item.payee || item.description || "Part"} ${item.amount ? formatTyped(item.amount, code, places) : ""}`}
                on={index === at}
                onPress={() => setAt(index)}
              />
            ))}
          </ScrollView>
        ) : null}
        <Card style={{ paddingVertical: 4 }}>
          {transfer ? null : (
            <Line
              icon={iconFor(row.category || row.payee, draft.type)}
              label={spent ? "Payee" : "From"}
              value={row.payee}
              empty={spent ? "Who did you pay?" : "Who paid you?"}
              bad={Boolean(errors[`rows.${at}.payee`])}
              onPress={() => setOpen("payee")}
            />
          )}
          <Line
            icon="wallet"
            label={transfer ? "From" : "Account"}
            value={account?.name ?? ""}
            empty="Choose an account"
            bad={Boolean(errors.accountId)}
            onPress={() => setOpen("account")}
          />
          {transfer ? (
            <Line
              icon="swap"
              label="To"
              value={target?.name ?? ""}
              empty="Choose an account"
              bad={Boolean(errors.toAccountId)}
              onPress={() => setOpen("to")}
            />
          ) : null}
          <Line
            icon="cal"
            label="Date"
            value={friendlyDay(draft.date, today())}
            empty=""
            onPress={() => setOpen("date")}
          />
          <Line
            icon="dots"
            label="More"
            value={moreText(row, options)}
            empty="Budget, tags, notes, split"
            bad={Boolean(errors.title)}
            onPress={() => setOpen("more")}
          />
        </Card>
        {transfer ? null : (
          <View>
            <T size={14} muted style={{ marginBottom: 6 }}>
              {usual ? `Category, usual for ${row.payee} first` : "Category"}
            </T>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={{ marginHorizontal: -18, flexGrow: 0 }}
              contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}
            >
              {categories.map((name) => (
                <Chip
                  key={name}
                  label={name}
                  on={row.category === name}
                  onPress={() => {
                    chosen.current.category = true;
                    changeRow({ category: row.category === name ? "" : name });
                  }}
                />
              ))}
              <Chip label="Other…" onPress={() => setOpen("category")} />
            </ScrollView>
          </View>
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: 18, gap: 8 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", margin: -4 }}>
          {KEYS.map((key) => (
            <View key={key} style={{ width: "33.33%", padding: 4 }}>
              <Press
                onPress={() => {
                  void Haptics.selectionAsync().catch(() => undefined);
                  // Works from the newest amount: quick taps come before a redraw.
                  changeRow((now) => ({
                    amount: pressKey(now.amount, key, places),
                  }));
                }}
                onLongPress={
                  key === "del" ? () => changeRow({ amount: "" }) : undefined
                }
                disabled={key === "." && places === 0}
                accessibilityLabel={
                  key === "del"
                    ? "Delete a digit"
                    : key === "."
                      ? "Decimal point"
                      : key
                }
                style={{
                  height: 54,
                  borderRadius: 18,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: c.card,
                }}
              >
                {key === "del" ? (
                  <Icon name="del" size={25} color={c.ink} />
                ) : (
                  <T size={26} weight="600">
                    {key === "." ? decimalMark() : key}
                  </T>
                )}
              </Press>
            </View>
          ))}
        </View>
        <Button
          kind="primary"
          busy={busy}
          label={
            editing
              ? "Save changes"
              : `Save ${KINDS.find((kind) => kind.value === draft.type)?.label.toLowerCase()}`
          }
          onPress={() => void save()}
        />
      </View>

      <Picker
        open={open === "payee"}
        onClose={() => setOpen("")}
        title={spent ? "Who did you pay?" : "Who paid you?"}
        options={people.map((item) => ({
          value: `id:${item.id}`,
          label: item.name,
        }))}
        value={`id:${row.payeeId}`}
        onPick={choosePayee}
        create={(name) => `Use “${name}”`}
      />
      <Picker
        open={open === "account" || open === "to"}
        onClose={() => setOpen("")}
        title={open === "to" ? "Where does it go?" : "Account"}
        options={options.accounts.map((item) => ({
          value: item.id,
          label: item.name,
          note: formatAmount(
            item.balance,
            item.currencyCode,
            item.decimalPlaces,
          ),
        }))}
        value={open === "to" ? draft.toAccountId : draft.accountId}
        onPick={(id) => {
          if (open === "to") return change({ toAccountId: id });
          chosen.current.account = true;
          change({
            accountId: id,
            currencyCode:
              options.accounts.find((item) => item.id === id)?.currencyCode ??
              "",
          });
        }}
      />
      <Picker
        open={open === "category"}
        onClose={() => setOpen("")}
        title="Category"
        options={options.categories.map((name) => ({
          value: name,
          label: name,
          icon: iconFor(name),
        }))}
        value={row.category}
        onPick={(category) => {
          chosen.current.category = true;
          changeRow({ category });
        }}
        create={(name) => `New category “${name}”`}
      />
      <DateSheet
        open={open === "date"}
        onClose={() => setOpen("")}
        title="Date"
        value={draft.date}
        onPick={(date) => change({ date })}
      />
      <Sheet
        open={open === "more"}
        onClose={() => setOpen("")}
        title={split ? `More, part ${at + 1}` : "More"}
        tall
      >
        {split ? (
          <Field
            label="Name for the whole"
            value={draft.title}
            onChange={(title) => change({ title })}
            error={errors.title}
          />
        ) : null}
        <Field
          label="Description"
          hint="Left empty, the payee is used."
          value={row.description}
          onChange={(description) => changeRow({ description })}
        />
        {spent ? (
          <>
            <Select
              label="Budget"
              value={row.budgetId}
              options={[
                { value: "", label: "No budget" },
                ...options.budgets.map(named),
              ]}
              onChange={(budgetId) => changeRow({ budgetId })}
            />
            <Select
              label="Bill"
              value={row.billId}
              options={[
                { value: "", label: "Not a bill" },
                ...options.bills.map(named),
              ]}
              onChange={(billId) => changeRow({ billId })}
            />
          </>
        ) : null}
        <Field
          label="Tags"
          hint="Separate with commas."
          value={row.tags}
          onChange={(tags) => changeRow({ tags })}
          autoCapitalize="none"
        />
        <Field
          label="Notes"
          value={row.notes}
          onChange={(notes) => changeRow({ notes })}
          multiline
          numberOfLines={3}
        />
        <AmountField
          label="Amount in another currency"
          value={row.foreignAmount}
          onChange={(foreignAmount) => changeRow({ foreignAmount })}
          error={errors[`rows.${at}.foreignAmount`]}
        />
        {row.foreignAmount ? (
          <Select
            label="Other currency"
            value={row.foreignCurrency}
            options={options.currencies
              .filter((item) => item.code !== code)
              .map((item) => ({
                value: item.code,
                label: `${item.name} (${item.code})`,
              }))}
            onChange={(foreignCurrency) => changeRow({ foreignCurrency })}
          />
        ) : null}
        <Button
          icon="plus"
          label={split ? "Add another part" : "Split into parts"}
          onPress={() => {
            change({
              title: draft.title || row.payee || row.description,
              rows: [
                ...draft.rows,
                { ...blankRow(), payee: row.payee, payeeId: row.payeeId },
              ],
            });
            setAt(draft.rows.length);
            setOpen("");
          }}
        />
        {split ? (
          <Button
            kind="danger"
            label={`Remove part ${at + 1}`}
            onPress={() => {
              change({ rows: draft.rows.filter((_, index) => index !== at) });
              setAt(0);
              setOpen("");
            }}
          />
        ) : null}
        <Button kind="primary" label="Done" onPress={() => setOpen("")} />
      </Sheet>
      <PhotoSheet
        open={open === "photo"}
        onClose={() => setOpen("")}
        receipt={receipt}
        onChange={setReceipt}
      />
      <Sheet
        open={open === "same"}
        onClose={() => setOpen("")}
        title="Is this a second one?"
      >
        <T muted>An identical transaction already exists in Firefly.</T>
        <Button
          kind="primary"
          label="Save this one as well"
          busy={busy}
          onPress={() => void save(true)}
        />
        <Button label="Do not save" onPress={() => setOpen("")} />
      </Sheet>
    </View>
  );
}

const named = ({ id, name }: { id: string; name: string }) => ({
  value: id,
  label: name,
});

/** What was typed so far, with a half-finished fraction left as it is. */
export function formatTyped(typed: string, code: string, places: number) {
  const plain = parseAmount(typed) ?? "0";
  const [, fraction] = typed.split(".");
  const digits = fraction === undefined ? 0 : Math.min(fraction.length, places);
  const text = formatAmount(plain, code, digits);
  return typed.endsWith(".")
    ? text.replace(/(\d)(\D*)$/, `$1${decimalMark()}$2`)
    : text;
}

function moreText(row: EntryRow, options: EntryOptions): string {
  return [
    options.budgets.find((item) => item.id === row.budgetId)?.name,
    options.bills.find((item) => item.id === row.billId)?.name,
    row.tags,
    row.description,
    row.notes ? "Note" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

function Line({
  icon,
  label,
  value,
  empty,
  bad,
  onPress,
}: {
  icon: IconName;
  label: string;
  value: string;
  empty: string;
  bad?: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Press
      onPress={onPress}
      accessibilityLabel={`${label}, ${value || empty}`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        minHeight: 46,
      }}
    >
      <Icon name={icon} size={20} color={bad ? c.bad : c.muted} />
      <T size={15} muted style={{ width: 70 }} maxFontSizeMultiplier={1.15}>
        {label}
      </T>
      <T
        weight={value ? "600" : "400"}
        color={bad ? c.bad : value ? c.ink : c.muted}
        numberOfLines={1}
        style={{ flex: 1 }}
      >
        {value || empty}
      </T>
      <Icon name="right" size={18} color={c.muted} />
    </Press>
  );
}

export function PhotoSheet({
  open,
  onClose,
  receipt = null,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  receipt?: Receipt | null;
  onChange: (receipt: Receipt | null) => void;
}) {
  const choose = async (from: "camera" | "library") => {
    try {
      const photo = await choosePhoto(from);
      if (photo) onChange(photo);
      onClose();
    } catch (error) {
      toast(error instanceof Error ? error.message : "That did not work.", {
        bad: true,
      });
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title="Receipt">
      {receipt ? (
        /\.pdf$/i.test(receipt.name) ? (
          <T weight="600">{receipt.name}</T>
        ) : (
          <Image
            source={{ uri: receipt.uri }}
            accessibilityLabel="The chosen photo"
            resizeMode="contain"
            style={{ height: 260, borderRadius: 16 }}
          />
        )
      ) : null}
      <Button
        icon="camera"
        label="Take a photo"
        onPress={() => void choose("camera")}
      />
      <Button
        icon="clip"
        label="Choose a photo"
        onPress={() => void choose("library")}
      />
      {receipt ? (
        <Button
          kind="danger"
          label="Remove the photo"
          onPress={() => {
            onChange(null);
            onClose();
          }}
        />
      ) : null}
    </Sheet>
  );
}
