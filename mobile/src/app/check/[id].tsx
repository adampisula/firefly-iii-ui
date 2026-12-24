import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { getAccount } from "../../../../src/features/accounts/service.ts";
import {
  amountInAccount,
  clearedBalance,
  loadUnreconciled,
} from "../../../../src/features/accounts/statement.ts";
import { setReconciled } from "../../../../src/features/entry/writes.ts";
import {
  absolute,
  addAmounts,
  negate,
} from "../../../../src/lib/finance/decimal.ts";
import { friendlyDay } from "../../../../src/lib/period.ts";
import { ApiClientError } from "@/lib/api";
import { amountOf } from "@/lib/numbers";
import { useChange, useRead } from "@/lib/query";
import { today } from "@/lib/today";
import { useColors } from "@/theme";
import { AmountField, DateField } from "@/ui/fields";
import { Icon } from "@/ui/icon";
import {
  Button,
  Card,
  Money,
  Press,
  Row,
  SubHead,
  T,
  useMoneyText,
} from "@/ui/kit";
import { Loaded, Screen } from "@/ui/screen";
import { goBack } from "@/lib/go-back";

export default function StatementCheck() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const money = useMoneyText();
  const [date, setDate] = useState(today());
  const [typed, setTyped] = useState("");
  // Unticked ones are remembered, so newly loaded lines start ticked.
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const { run, busy } = useChange();
  const read = useRead(["check", id, date], async (client) => {
    const [account, open] = await Promise.all([
      getAccount(client, id, date),
      loadUnreconciled(client, id, date),
    ]);
    if (!account)
      throw new ApiClientError("This account no longer exists.", "missing");
    return { account, ...open };
  });
  const data = read.data;
  const code = data?.account.currencyCode ?? "EUR";
  const places = data?.account.decimalPlaces ?? 2;
  const items = data?.items ?? [];
  const cleared = data
    ? clearedBalance(
        data.account.currentBalance,
        items
          .filter((item) => off.has(item.id))
          .map((item) => amountInAccount(item, code)),
        places,
      )
    : "0";
  const bank = amountOf(typed);
  const valid = /^-?\d+(\.\d+)?$/.test(bank);
  const apart = valid ? addAmounts([bank, negate(cleared)], places) : null;
  const even = apart !== null && !/[1-9]/.test(apart);
  const ticked = items.filter((item) => !off.has(item.id));
  const partial = data ? data.total > items.length : false;

  const finish = async () => {
    let done = 0;
    const result = await run(async (client) => {
      for (const item of ticked) {
        await setReconciled(client, item.id, true);
        done += 1;
      }
    }, `${ticked.length} marked as checked`);
    if (result.ok) goBack();
    // What was marked is no longer in the list, so trying again is safe.
    else if (done > 0) void read.refetch();
  };

  return (
    <Screen
      header={<SubHead title="Statement check" />}
      footer={
        <>
          <T
            weight="600"
            color={even ? c.accent : c.warn}
            style={{ textAlign: "center" }}
            accessibilityLiveRegion="polite"
          >
            {!valid
              ? "Enter what your bank says"
              : even
                ? "It matches"
                : `${money(absolute(apart ?? "0"), code, places)} apart`}
          </T>
          <Button
            kind="primary"
            label={`Finish, ${ticked.length} checked`}
            disabled={!even || partial || ticked.length === 0}
            busy={busy}
            onPress={() => void finish()}
          />
        </>
      }
    >
      <DateField label="Statement date" value={date} onChange={setDate} />
      <AmountField
        label={`Balance on the statement in ${code}`}
        value={typed}
        onChange={setTyped}
        error={typed && !valid ? "Enter an amount, such as 250.00." : undefined}
        inputMode={undefined}
        keyboardType="numbers-and-punctuation"
      />
      <Loaded read={read}>
        {({ account }) => (
          <>
            <Card>
              <Row>
                <T muted style={{ flex: 1 }}>
                  Ticked so far
                </T>
                <Money
                  size={22}
                  weight="700"
                  amount={cleared}
                  code={code}
                  places={places}
                />
              </Row>
            </Card>
            <T muted>
              {items.length > 0
                ? `${account.name}: untick what is not on your statement.`
                : `Everything in ${account.name} up to this day is checked.`}
            </T>
            {partial ? (
              <T weight="600" color={c.warn}>
                There are {data?.total} unchecked transactions, more than fit
                here. Choose an earlier date and check them in steps.
              </T>
            ) : null}
            {items.length > 0 ? (
              <Card style={{ paddingVertical: 6 }}>
                {items.map((item) => {
                  const on = !off.has(item.id);
                  return (
                    <Press
                      key={item.id}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      onPress={() =>
                        setOff((now) => {
                          const next = new Set(now);
                          if (!next.delete(item.id)) next.add(item.id);
                          return next;
                        })
                      }
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                        minHeight: 56,
                      }}
                    >
                      <View
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: 9,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: on ? c.accent : "transparent",
                          borderWidth: on ? 0 : 2,
                          borderColor: c.muted,
                        }}
                      >
                        {on ? (
                          <Icon name="check" size={17} color={c.on} />
                        ) : null}
                      </View>
                      <View style={{ flex: 1 }}>
                        <T weight="600" numberOfLines={1}>
                          {item.type === "transfer"
                            ? item.title
                            : item.party || item.title}
                        </T>
                        <T size={14} muted>
                          {friendlyDay(item.date, today())}
                        </T>
                      </View>
                      <Money
                        weight="600"
                        amount={amountInAccount(item, code)}
                        code={code}
                        places={places}
                        plus
                      />
                    </Press>
                  );
                })}
              </Card>
            ) : null}
            <Button
              kind="link"
              icon="plus"
              label="Add one that is missing"
              onPress={() =>
                router.push({ pathname: "/add", params: { accountId: id } })
              }
            />
          </>
        )}
      </Loaded>
    </Screen>
  );
}
