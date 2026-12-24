import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  getPiggyBank,
  piggyPayload,
  validatePiggyDraft,
  type PiggyBankRecord,
} from "../../../../src/features/piggy-banks/service.ts";
import type { EntryOptions } from "../../../../src/features/entry/draft.ts";
import { tidyAmount } from "../../../../src/lib/finance/decimal.ts";
import { requireValid } from "../../../../src/lib/forms.ts";
import { useChoices } from "@/lib/loaders";
import { amountOf } from "@/lib/numbers";
import { useChange, useRead } from "@/lib/query";
import { today } from "@/lib/today";
import { AmountField, DateField, Field, Select } from "@/ui/fields";
import { FormScreen } from "@/ui/form";
import { SubHead } from "@/ui/kit";
import { Loaded, Screen } from "@/ui/screen";

export default function EditGoal() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const read = useRead(
    ["goal", id],
    (client) => getPiggyBank(client, id ?? ""),
    {
      enabled: Boolean(id),
    },
  );
  const choices = useChoices();
  if ((id && !read.data) || !choices.data)
    return (
      <Screen>
        <SubHead title="Goal" close />
        <Loaded read={choices.data ? read : choices}>{() => null}</Loaded>
      </Screen>
    );
  return (
    <Form goal={read.data ?? undefined} accounts={choices.data.accounts} />
  );
}

function Form({
  goal,
  accounts,
}: {
  goal?: PiggyBankRecord;
  accounts: EntryOptions["accounts"];
}) {
  const change = useChange();
  const own = accounts.filter((account) => account.type === "asset");
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(tidyAmount(goal?.targetAmount ?? ""));
  const [saved, setSaved] = useState("");
  const [by, setBy] = useState(goal?.targetDate?.slice(0, 10) ?? "");
  const [notes, setNotes] = useState(goal?.notes ?? "");
  const [account, setAccount] = useState(
    (own.find((item) => item.role === "savingAsset") ?? own[0])?.id ?? "",
  );
  const { errors } = change;
  return (
    <FormScreen
      title={goal ? "Edit goal" : "New goal"}
      change={change}
      saved={goal ? "Goal saved" : `${name.trim()} added`}
      onSave={async (client) => {
        const draft = {
          name,
          targetAmount: amountOf(target) || "0",
          startDate: goal?.startDate?.slice(0, 10) ?? today(),
          targetDate: by,
          order: "",
          notes,
          objectGroupTitle: goal?.objectGroupTitle ?? "",
          accountId: account,
          currentAmount: amountOf(saved) || "0",
          currencyCode:
            goal?.currencyCode ??
            own.find((item) => item.id === account)?.currencyCode ??
            "",
        };
        requireValid(validatePiggyDraft(draft, Boolean(goal)));
        await (goal
          ? client.request("piggy-banks.update", {
              pathParameters: { piggyBank: goal.id },
              body: piggyPayload(draft, true),
            })
          : client.request("piggy-banks.store", { body: piggyPayload(draft) }));
      }}
      remove={
        goal
          ? {
              label: "Delete goal",
              text: "The money stays in your account and is no longer set aside.",
              done: "Goal deleted",
              to: "/plan",
              run: (client) =>
                client.request("piggy-banks.delete", {
                  pathParameters: { piggyBank: goal.id },
                }),
            }
          : undefined
      }
    >
      <Field
        label="What for"
        value={name}
        onChange={setName}
        error={errors.name}
        placeholder="Summer trip"
        autoFocus={!goal}
      />
      <AmountField
        label="How much (optional)"
        value={target}
        onChange={setTarget}
        error={errors.targetAmount ?? errors.target_amount}
      />
      <DateField
        label="By when"
        value={by}
        onChange={setBy}
        error={errors.targetDate ?? errors.target_date}
        clear="No target date"
      />
      {goal ? null : (
        <>
          <Select
            label="Where is the money?"
            value={account}
            options={own.map((item) => ({ value: item.id, label: item.name }))}
            onChange={setAccount}
            error={errors.accountId}
          />
          <AmountField
            label="Already saved"
            value={saved}
            onChange={setSaved}
            error={errors.currentAmount}
          />
        </>
      )}
      <Field label="Notes" value={notes} onChange={setNotes} multiline />
    </FormScreen>
  );
}
