import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  accountPayload,
  ASSET_ROLES,
  getAccount,
  LIABILITY_DIRECTIONS,
  LIABILITY_TYPES,
  validateAccountDraft,
  type AccountDraft,
  type AccountRecord,
} from "../../../../src/features/accounts/service.ts";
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

const KINDS = [
  ...ASSET_ROLES.map((item) => ({
    value: `asset:${item.value}`,
    label: item.label,
  })),
  ...LIABILITY_TYPES.map((item) => ({
    value: `liability:${item.value}`,
    label: item.label,
  })),
];
const INTEREST = [
  { value: "yearly", label: "Every year" },
  { value: "monthly", label: "Every month" },
  { value: "daily", label: "Every day" },
];

export default function EditAccount() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const read = useRead(
    ["account", id],
    (client) => getAccount(client, id ?? ""),
    {
      enabled: Boolean(id),
    },
  );
  const choices = useChoices();
  if ((id && !read.data) || !choices.data)
    return (
      <Screen>
        <SubHead title="Account" close />
        <Loaded read={choices.data ? read : choices}>{() => null}</Loaded>
      </Screen>
    );
  return (
    <Form
      account={read.data ?? undefined}
      currencies={choices.data.currencies}
      usual={choices.data.accounts[0]?.currencyCode}
    />
  );
}

function Form({
  account,
  currencies,
  usual,
}: {
  account?: AccountRecord;
  currencies: readonly { code: string; name: string }[];
  usual?: string;
}) {
  const change = useChange();
  const [draft, setDraft] = useState<AccountDraft>({
    name: account?.name ?? "",
    type: account?.type ?? "asset",
    accountRole: account ? (account.role ?? "defaultAsset") : "defaultAsset",
    currencyCode:
      account?.currencyCode ?? usual ?? currencies[0]?.code ?? "EUR",
    active: account?.active ?? true,
    includeNetWorth: account?.includeNetWorth ?? true,
    openingBalance: tidyAmount(account?.openingBalance ?? ""),
    openingBalanceDate: account?.openingBalanceDate?.slice(0, 10) ?? today(),
    virtualBalance: tidyAmount(account?.virtualBalance ?? ""),
    iban: account?.iban ?? "",
    bic: account?.bic ?? "",
    accountNumber: account?.accountNumber ?? "",
    notes: account?.notes ?? "",
    creditCardType: account?.creditCardType ?? "",
    monthlyPaymentDate: account?.monthlyPaymentDate?.slice(0, 10) ?? "",
    liabilityType: account?.liabilityType ?? "",
    liabilityDirection: account?.liabilityDirection ?? "debit",
    interest: account?.interest ?? "0",
    interestPeriod: account?.interestPeriod ?? "yearly",
  });
  const patch = (next: Partial<AccountDraft>) =>
    setDraft((now) => ({ ...now, ...next }));
  const owed = draft.type === "liability";
  const card = draft.accountRole === "ccAsset" && !owed;
  const kind = owed
    ? `liability:${draft.liabilityType}`
    : `asset:${draft.accountRole}`;
  const { errors } = change;
  return (
    <FormScreen
      title={account ? "Edit account" : "New account"}
      change={change}
      saved={account ? "Account saved" : `${draft.name.trim()} added`}
      onSave={async (client) => {
        const openingBalance = amountOf(draft.openingBalance);
        const ready: AccountDraft = {
          ...draft,
          openingBalance,
          openingBalanceDate: openingBalance ? draft.openingBalanceDate : "",
          virtualBalance: amountOf(draft.virtualBalance),
          accountRole: owed ? "" : draft.accountRole,
          creditCardType: card ? "monthlyFull" : "",
          interest: draft.interest.trim().replace(",", "."),
        };
        requireValid(validateAccountDraft(ready));
        if (!account) {
          await client.request("accounts.store", {
            body: accountPayload(ready),
          });
          return;
        }
        const body = accountPayload(ready, true);
        // An account keeps the currency its transactions were made in.
        delete body.currency_code;
        await client.request("accounts.update", {
          pathParameters: { account: account.id },
          body,
        });
      }}
      remove={
        account
          ? {
              label: "Delete account",
              text: `All transactions of ${account.name} are deleted with it. To keep them, turn off “In use” instead.`,
              done: "Account deleted",
              to: "/accounts",
              run: (client) =>
                client.request("accounts.delete", {
                  pathParameters: { account: account.id },
                }),
            }
          : undefined
      }
    >
      <Field
        label="Name"
        value={draft.name}
        onChange={(name) => patch({ name })}
        error={errors.name}
        placeholder="Checking"
        autoFocus={!account}
      />
      <Select
        label="Kind"
        value={kind}
        options={
          // Firefly cannot turn an account into a loan or back.
          account
            ? KINDS.filter((item) => item.value.startsWith(`${draft.type}:`))
            : KINDS
        }
        onChange={(value) => {
          const [type, detail] = value.split(":");
          patch(
            type === "asset"
              ? { type, accountRole: detail }
              : { type, liabilityType: detail },
          );
        }}
        error={errors.accountRole ?? errors.liabilityType}
      />
      {account ? null : (
        <Select
          label="Currency"
          value={draft.currencyCode}
          options={currencies.map((item) => ({
            value: item.code,
            label: `${item.name} (${item.code})`,
          }))}
          onChange={(currencyCode) => patch({ currencyCode })}
        />
      )}
      {owed ? (
        <>
          <Select
            label="Who owes whom"
            value={draft.liabilityDirection}
            options={LIABILITY_DIRECTIONS}
            onChange={(liabilityDirection) => patch({ liabilityDirection })}
          />
          <Field
            label="Interest in percent"
            value={draft.interest}
            onChange={(interest) => patch({ interest })}
            error={errors.interest}
            inputMode="decimal"
          />
          <Select
            label="Interest is added"
            value={draft.interestPeriod}
            options={INTEREST}
            onChange={(interestPeriod) => patch({ interestPeriod })}
          />
        </>
      ) : null}
      <AmountField
        label={
          owed ? "Starting amount" : `Starting balance in ${draft.currencyCode}`
        }
        value={draft.openingBalance}
        onChange={(openingBalance) => patch({ openingBalance })}
        error={errors.openingBalance ?? errors.opening_balance}
        inputMode={undefined}
        keyboardType="numbers-and-punctuation"
      />
      {draft.openingBalance ? (
        <DateField
          label="On"
          value={draft.openingBalanceDate}
          onChange={(openingBalanceDate) => patch({ openingBalanceDate })}
          error={errors.openingBalanceDate}
        />
      ) : null}
      {card ? (
        <DateField
          label="Card is paid each month from"
          value={draft.monthlyPaymentDate}
          onChange={(monthlyPaymentDate) => patch({ monthlyPaymentDate })}
          error={errors.monthlyPaymentDate}
        />
      ) : null}
      <Field
        label="IBAN"
        value={draft.iban}
        onChange={(iban) => patch({ iban })}
        error={errors.iban}
        autoCapitalize="characters"
        autoCorrect={false}
      />
      <Field
        label="Notes"
        value={draft.notes}
        onChange={(notes) => patch({ notes })}
        multiline
      />
      <Toggle
        label="Counts for net worth"
        value={draft.includeNetWorth}
        onChange={(includeNetWorth) => patch({ includeNetWorth })}
      />
      {account ? (
        <Toggle
          label="In use"
          value={draft.active}
          onChange={(active) => patch({ active })}
        />
      ) : null}
    </FormScreen>
  );
}
