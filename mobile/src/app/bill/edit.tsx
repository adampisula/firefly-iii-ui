import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  billPayload,
  getBill,
  REPEAT_FREQUENCIES,
  validateBillDraft,
  type BillRecord,
} from "../../../../src/features/subscriptions/service.ts";
import { tidyAmount } from "../../../../src/lib/finance/decimal.ts";
import { requireValid } from "../../../../src/lib/forms.ts";
import { useChoices } from "@/lib/loaders";
import { amountOf } from "@/lib/numbers";
import { useChange, useRead } from "@/lib/query";
import { today } from "@/lib/today";
import { AmountField, DateField, Field, Select, Toggle } from "@/ui/fields";
import { FormScreen } from "@/ui/form";
import { SubHead } from "@/ui/kit";
import { Loaded, Screen } from "@/ui/screen";

const LABELS: Readonly<Record<string, string>> = {
  monthly: "Every month",
  weekly: "Every week",
  quarterly: "Every quarter",
  "half-year": "Every half year",
  yearly: "Every year",
};

export default function EditBill() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const read = useRead(["bill", id], (client) => getBill(client, id ?? ""), {
    enabled: Boolean(id),
  });
  const choices = useChoices();
  if ((id && !read.data) || !choices.data)
    return (
      <Screen>
        <SubHead title="Bill" close />
        <Loaded read={choices.data ? read : choices}>{() => null}</Loaded>
      </Screen>
    );
  return (
    <Form bill={read.data ?? undefined} currencies={choices.data.currencies} />
  );
}

function Form({
  bill,
  currencies,
}: {
  bill?: BillRecord;
  currencies: readonly { code: string; name: string }[];
}) {
  const change = useChange();
  const same = !bill || bill.amountMin === bill.amountMax;
  const [draft, setDraft] = useState({
    name: bill?.name ?? "",
    amountMin: tidyAmount(bill?.amountMin ?? ""),
    amountMax: same ? "" : tidyAmount(bill.amountMax),
    currencyCode: bill?.currencyCode ?? currencies[0]?.code ?? "EUR",
    date: bill?.date.slice(0, 10) ?? today(),
    endDate: bill?.endDate?.slice(0, 10) ?? "",
    extensionDate: bill?.extensionDate?.slice(0, 10) ?? "",
    repeatFreq: bill?.repeatFreq ?? "monthly",
    skip: String(bill?.skip ?? 0),
    active: bill?.active ?? true,
    notes: bill?.notes ?? "",
    objectGroupTitle: bill?.objectGroupTitle ?? "",
  });
  const set = (key: keyof typeof draft) => (value: string | boolean) =>
    setDraft((now) => ({ ...now, [key]: value }));
  const { errors } = change;
  return (
    <FormScreen
      title={bill ? "Edit bill" : "New bill"}
      change={change}
      saved={bill ? "Bill saved" : `${draft.name.trim()} added`}
      onSave={async (client) => {
        const amountMin = amountOf(draft.amountMin);
        const ready = {
          ...draft,
          amountMin,
          amountMax: amountOf(draft.amountMax) || amountMin,
        };
        requireValid(validateBillDraft(ready));
        await (bill
          ? client.request("bills.update", {
              pathParameters: { bill: bill.id },
              body: billPayload(ready, true),
            })
          : client.request("bills.store", { body: billPayload(ready) }));
      }}
      remove={
        bill
          ? {
              label: "Delete bill",
              text: "Payments you already made stay in your accounts.",
              done: "Bill deleted",
              to: "/plan",
              run: (client) =>
                client.request("bills.delete", {
                  pathParameters: { bill: bill.id },
                }),
            }
          : undefined
      }
    >
      <Field
        label="Name"
        value={draft.name}
        onChange={set("name")}
        error={errors.name}
        placeholder="Rent"
        autoFocus={!bill}
      />
      <AmountField
        label={`Amount in ${draft.currencyCode}`}
        value={draft.amountMin}
        onChange={set("amountMin")}
        error={errors.amountMin ?? errors.amount_min}
      />
      <AmountField
        label="Up to (optional)"
        hint="For a bill that is not the same every time."
        value={draft.amountMax}
        onChange={set("amountMax")}
        error={errors.amountMax ?? errors.amount_max}
      />
      <Select
        label="How often"
        value={draft.repeatFreq}
        options={REPEAT_FREQUENCIES.map((value) => ({
          value,
          label: LABELS[value],
        }))}
        onChange={set("repeatFreq")}
        error={errors.repeatFreq}
      />
      <DateField
        label="First due on"
        value={draft.date}
        onChange={set("date")}
        error={errors.date}
      />
      <DateField
        label="Ends on"
        value={draft.endDate}
        onChange={set("endDate")}
        error={errors.endDate}
        clear="No end date"
      />
      {currencies.length > 1 ? (
        <Select
          label="Currency"
          value={draft.currencyCode}
          options={currencies.map((item) => ({
            value: item.code,
            label: `${item.name} (${item.code})`,
          }))}
          onChange={set("currencyCode")}
        />
      ) : null}
      <Field
        label="Notes"
        value={draft.notes}
        onChange={set("notes")}
        multiline
      />
      {bill ? (
        <Toggle label="Active" value={draft.active} onChange={set("active")} />
      ) : null}
    </FormScreen>
  );
}
