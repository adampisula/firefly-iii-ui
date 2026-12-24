import { useState } from "react";
import { View } from "react-native";
import { parseAmount } from "../../../src/features/entry/draft.ts";
import {
  getPiggyBank,
  moveMoney,
  type PiggyBankRecord,
} from "../../../src/features/piggy-banks/service.ts";
import { negate } from "../../../src/lib/finance/decimal.ts";
import { FormProblem } from "../../../src/lib/forms.ts";
import { useChange } from "@/lib/query";
import { AmountField, Select } from "@/ui/fields";
import { Button, Segments, T, useMoneyText } from "@/ui/kit";
import { Sheet } from "@/ui/sheet";

type Way = "in" | "out";

export function MoveMoney({
  goal,
  onClose,
}: {
  goal: PiggyBankRecord | null;
  onClose: () => void;
}) {
  return (
    <Sheet open={goal !== null} onClose={onClose} title={goal?.name ?? ""}>
      {goal ? <Form key={goal.id} goal={goal} onClose={onClose} /> : <View />}
    </Sheet>
  );
}

function Form({
  goal,
  onClose,
}: {
  goal: PiggyBankRecord;
  onClose: () => void;
}) {
  const money = useMoneyText();
  const [way, setWay] = useState<Way>("in");
  const [amount, setAmount] = useState("");
  const [account, setAccount] = useState(goal.accounts[0]?.accountId ?? "");
  const { run, busy, errors } = useChange();
  const save = async () => {
    const result = await run(
      async (client) => {
        const change = parseAmount(amount);
        if (!change || !/[1-9]/.test(change))
          throw new FormProblem("Enter an amount above zero.", {
            amount: "Enter an amount above zero.",
          });
        // Read it again: the list we send replaces the one in Firefly.
        const now = await getPiggyBank(client, goal.id);
        if (!now) throw new FormProblem("This goal no longer exists.");
        const accounts = moveMoney(
          now,
          account,
          way === "out" ? negate(change) : change,
        );
        if (!accounts)
          throw new FormProblem("There is less than that in this goal.", {
            amount: "There is less than that in this goal.",
          });
        await client.request("piggy-banks.update", {
          pathParameters: { piggyBank: goal.id },
          body: { accounts },
        });
      },
      way === "in" ? `Added to ${goal.name}` : `Taken out of ${goal.name}`,
    );
    if (result.ok) onClose();
  };
  return (
    <>
      <T muted>
        {money(goal.currentAmount, goal.currencyCode, goal.decimalPlaces)} is
        set aside. The money stays in your account.
      </T>
      <Segments<Way>
        options={[
          { value: "in", label: "Put in" },
          { value: "out", label: "Take out" },
        ]}
        value={way}
        onChange={setWay}
      />
      <AmountField
        label={`Amount in ${goal.currencyCode}`}
        value={amount}
        onChange={setAmount}
        error={errors.amount}
        autoFocus
      />
      {goal.accounts.length > 1 ? (
        <Select
          label="Account"
          value={account}
          options={goal.accounts.map((item) => ({
            value: item.accountId,
            label: item.name,
          }))}
          onChange={setAccount}
        />
      ) : null}
      <Button
        kind="primary"
        label={way === "in" ? "Put aside" : "Take out"}
        busy={busy}
        onPress={() => void save()}
      />
    </>
  );
}
