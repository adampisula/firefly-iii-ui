import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  getPiggyBank,
  getPiggyEvents,
} from "../../../../src/features/piggy-banks/service.ts";
import { friendlyDay, longDay } from "../../../../src/lib/period.ts";
import { ratioOf } from "@/lib/plan";
import { useRead } from "@/lib/query";
import { today } from "@/lib/today";
import { MoveMoney } from "@/screens/move-money";
import { goalNote } from "@/screens/goal-note";
import {
  Bar,
  Button,
  Card,
  Fact,
  IconButton,
  Item,
  Money,
  Section,
  SubHead,
  T,
  useMoneyText,
} from "@/ui/kit";
import { Loaded, Screen, StaleNote } from "@/ui/screen";

export default function Goal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const money = useMoneyText();
  const [moving, setMoving] = useState(false);
  const read = useRead(["goal", id], (client) => getPiggyBank(client, id));
  const events = useRead(["goal", id, "events"], (client) =>
    getPiggyEvents(client, id),
  );
  return (
    <Screen reads={[read, events]}>
      <SubHead title={read.data?.name ?? "Goal"}>
        <IconButton
          bare
          icon="edit"
          label="Edit goal"
          onPress={() =>
            router.push({ pathname: "/goal/edit", params: { id } })
          }
        />
      </SubHead>
      <StaleNote reads={[read]} />
      <Loaded read={read}>
        {(goal) => {
          if (!goal) return <T muted>This goal no longer exists.</T>;
          const target = Number(goal.targetAmount) > 0;
          return (
            <>
              <Card style={{ padding: 18, gap: 8 }}>
                <T size={15} muted>
                  Saved
                </T>
                <Money
                  size={36}
                  weight="700"
                  amount={goal.currentAmount}
                  code={goal.currencyCode}
                  places={goal.decimalPlaces}
                />
                {target ? (
                  <Bar
                    height={8}
                    ratio={ratioOf(goal.currentAmount, goal.targetAmount)}
                  />
                ) : null}
                <T size={15} muted>
                  {target
                    ? `of ${money(goal.targetAmount, goal.currencyCode, goal.decimalPlaces)}. ${goalNote(goal, money)}.`
                    : "No target amount"}
                </T>
                <Button
                  kind="primary"
                  label="Add or take out money"
                  onPress={() => setMoving(true)}
                  style={{ marginTop: 6 }}
                />
              </Card>
              <Card style={{ paddingVertical: 4 }}>
                {goal.accounts.map((account, index) => (
                  <Fact
                    key={account.accountId}
                    first={index === 0}
                    label={account.name}
                  >
                    {money(
                      account.currentAmount,
                      account.currencyCode,
                      account.decimalPlaces,
                    )}
                  </Fact>
                ))}
                {goal.targetDate ? (
                  <Fact label="Target date">{longDay(goal.targetDate)}</Fact>
                ) : null}
                {goal.notes ? <Fact label="Notes">{goal.notes}</Fact> : null}
              </Card>
              <Section title="History" />
              <Loaded read={events}>
                {(list) => (
                  <Card style={{ paddingVertical: 6 }}>
                    {list.length > 0 ? (
                      list.map((event) => (
                        <Item
                          key={event.id}
                          icon={event.amount.startsWith("-") ? "swap" : "in"}
                          title={
                            event.amount.startsWith("-")
                              ? "Taken out"
                              : "Put in"
                          }
                          note={friendlyDay(event.date ?? "", today())}
                          end={
                            <Money
                              weight="600"
                              amount={event.amount}
                              code={goal.currencyCode}
                              places={goal.decimalPlaces}
                              plus
                            />
                          }
                        />
                      ))
                    ) : (
                      <T muted style={{ paddingVertical: 12 }}>
                        No money put in yet.
                      </T>
                    )}
                  </Card>
                )}
              </Loaded>
              <MoveMoney
                goal={moving ? goal : null}
                onClose={() => setMoving(false)}
              />
            </>
          );
        }}
      </Loaded>
    </Screen>
  );
}
