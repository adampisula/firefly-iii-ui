import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import {
  budgetTone,
  monthPace,
} from "../../../../src/features/budgets/month.ts";
import { listLimitsInRange } from "../../../../src/features/budgets/service.ts";
import { frequencyLabel } from "../../../../src/features/subscriptions/service.ts";
import type { PiggyBankRecord } from "../../../../src/features/piggy-banks/service.ts";
import { absolute, addAmounts } from "../../../../src/lib/finance/decimal.ts";
import {
  friendlyDay,
  relativeDays,
  resolvePeriod,
  shiftPeriod,
  type Period,
} from "../../../../src/lib/period.ts";
import { useBills, useBudgets, useGoals } from "@/lib/loaders";
import { billTotals, budgetCurrency, budgetTotal, ratioOf } from "@/lib/plan";
import { useChange, useRead } from "@/lib/query";
import { today } from "@/lib/today";
import { goalNote } from "@/screens/goal-note";
import { MoveMoney } from "@/screens/move-money";
import { useColors } from "@/theme";
import { iconFor, Icon } from "@/ui/icon";
import {
  Bar,
  Button,
  Card,
  Empty,
  Head,
  IconButton,
  Item,
  Money,
  Press,
  Row,
  Section,
  Segments,
  T,
  Tile,
  useMoneyText,
} from "@/ui/kit";
import { MonthButton } from "@/ui/month";
import { Loaded, Screen, StaleNote } from "@/ui/screen";

type Part = "budgets" | "bills" | "goals";

export default function Plan() {
  const [part, setPart] = useState<Part>("budgets");
  const [month, setMonth] = useState<Period>(() =>
    resolvePeriod(undefined, today()),
  );
  const budgets = useBudgets(month, part === "budgets");
  const bills = useBills(month, part === "bills");
  const goals = useGoals(part === "goals");
  const read = { budgets, bills, goals }[part];
  const add = {
    budgets: { label: "Add a budget", path: "/budget/edit" },
    bills: { label: "Add a bill", path: "/bill/edit" },
    goals: { label: "Add a goal", path: "/goal/edit" },
  } as const;
  return (
    <Screen reads={[read]}>
      <Head title="Plan">
        {part === "goals" ? null : (
          <MonthButton period={month} onChange={setMonth} ahead={3} />
        )}
        <IconButton
          icon="plus"
          label={add[part].label}
          onPress={() => router.push(add[part].path)}
        />
      </Head>
      <Segments<Part>
        options={[
          { value: "budgets", label: "Budgets" },
          { value: "bills", label: "Bills" },
          { value: "goals", label: "Goals" },
        ]}
        value={part}
        onChange={setPart}
      />
      <StaleNote reads={[read]} />
      {part === "budgets" ? (
        <Loaded read={budgets}>
          {(data) => <Budgets data={data} month={month} />}
        </Loaded>
      ) : part === "bills" ? (
        <Loaded read={bills}>{(data) => <Bills data={data} />}</Loaded>
      ) : (
        <Loaded read={goals}>{(data) => <Goals goals={data} />}</Loaded>
      )}
    </Screen>
  );
}

function Budgets({
  data,
  month,
}: {
  data: NonNullable<ReturnType<typeof useBudgets>["data"]>;
  month: Period;
}) {
  const c = useColors();
  const money = useMoneyText();
  const day = today();
  const code = budgetCurrency(data.lines, data.primary.code);
  const total = budgetTotal(data.lines, code, month, day);
  const pace = monthPace(month, day);
  if (data.lines.length === 0)
    return (
      <Empty
        icon="plan"
        title="Plan what you want to spend"
        text="A budget sets a limit for a month, for example for groceries."
      >
        <Button
          kind="primary"
          label="Add a budget"
          onPress={() => router.push("/budget/edit")}
        />
      </Empty>
    );
  const over = total?.left.startsWith("-");
  return (
    <>
      {total ? (
        <Card style={{ paddingHorizontal: 18 }}>
          <Row style={{ flexWrap: "wrap" }}>
            <View style={{ flexGrow: 1 }}>
              <T size={15} muted>
                {over ? "Over " : "Left of "}
                {money(total.limit, total.code, total.places)}
              </T>
              <Money
                size={36}
                weight="700"
                amount={absolute(total.left)}
                code={total.code}
                places={total.places}
                color={over ? c.bad : c.ink}
              />
            </View>
            {month.current ? (
              <View style={{ alignItems: "flex-end" }}>
                <T size={15} muted>
                  {total.daysLeft === 1
                    ? "Last day"
                    : `${total.daysLeft} days to go`}
                </T>
                {total.perDay ? (
                  <T weight="600">
                    {money(total.perDay, total.code, total.places)} a day
                  </T>
                ) : null}
              </View>
            ) : null}
          </Row>
        </Card>
      ) : (
        <CopyLimits month={month} />
      )}
      <Card style={{ paddingVertical: 4 }}>
        {data.lines.map((line) => {
          const tone = budgetTone(line.ratio, pace);
          return (
            <Press
              key={line.budget.id}
              onPress={() =>
                router.push({
                  pathname: "/budget/[id]",
                  params: { id: line.budget.id, month: month.key },
                })
              }
              style={{ gap: 7, paddingVertical: 11 }}
            >
              <Row>
                <Icon
                  name={iconFor(line.budget.name)}
                  size={20}
                  color={c.muted}
                />
                <T weight="600" style={{ flex: 1 }} numberOfLines={1}>
                  {line.budget.name}
                </T>
                <T
                  weight="700"
                  color={tone === "bad" ? c.bad : line.left ? c.ink : c.accent}
                >
                  {line.left === null
                    ? "Set a limit"
                    : line.left.startsWith("-")
                      ? `${money(absolute(line.left), line.currencyCode, line.decimalPlaces)} over`
                      : `${money(line.left, line.currencyCode, line.decimalPlaces)} left`}
                </T>
              </Row>
              {line.limit ? (
                <Bar
                  ratio={line.ratio ?? 0}
                  tone={
                    tone === "bad"
                      ? c.bad
                      : tone === "warn"
                        ? c.warn
                        : undefined
                  }
                />
              ) : null}
              <T size={14} color={tone === "warn" ? c.warn : c.muted}>
                {money(line.spent, line.currencyCode, line.decimalPlaces)}
                {line.limit
                  ? ` of ${money(line.limit.amount, line.currencyCode, line.decimalPlaces)}`
                  : " spent"}
                {tone === "warn" ? " · going fast" : ""}
              </T>
            </Press>
          );
        })}
      </Card>
    </>
  );
}

function CopyLimits({ month }: { month: Period }) {
  const c = useColors();
  const { run, busy } = useChange();
  const money = useMoneyText();
  const before = shiftPeriod(month, -1, today()) as Period;
  const read = useRead(["limits", before.key], (client) =>
    listLimitsInRange(client, before.start, before.end),
  );
  const limits = (read.data ?? []).filter(
    (limit) => limit.start === before.start && limit.end === before.end,
  );
  const name = month.label.split(" ")[0];
  const from = before.label.split(" ")[0];
  const codes = new Set(limits.map((limit) => limit.currencyCode));
  return (
    <Card style={{ alignItems: "center", gap: 12, paddingVertical: 24 }}>
      <Tile icon="plan" tone={c.accent} />
      <T size={24} weight="700">
        Plan {name}
      </T>
      <T muted style={{ textAlign: "center" }}>
        {limits.length > 0
          ? `Start with the limits you had in ${from}, then change what you need.`
          : "Tap a budget below to set its limit."}
      </T>
      {limits.length > 0 ? (
        <Button
          kind="primary"
          busy={busy}
          style={{ alignSelf: "stretch" }}
          label={
            codes.size === 1
              ? `Copy ${from}, ${money(
                  addAmounts(
                    limits.map((limit) => limit.amount),
                    limits[0].decimalPlaces,
                  ),
                  limits[0].currencyCode,
                  limits[0].decimalPlaces,
                )}`
              : `Copy ${from}`
          }
          onPress={() =>
            void run(async (client) => {
              const taken = new Set(
                (await listLimitsInRange(client, month.start, month.end)).map(
                  (limit) => limit.budgetId,
                ),
              );
              // One by one: a failure leaves a state that can be repeated.
              for (const limit of limits)
                if (!taken.has(limit.budgetId))
                  await client.request("budgets.limits.store", {
                    pathParameters: { budget: limit.budgetId },
                    body: {
                      start: month.start,
                      end: month.end,
                      amount: limit.amount,
                      currency_code: limit.currencyCode,
                    },
                  });
            }, `Limits copied from ${from}`)
          }
        />
      ) : null}
    </Card>
  );
}

function Bills({
  data,
}: {
  data: NonNullable<ReturnType<typeof useBills>["data"]>;
}) {
  const c = useColors();
  const money = useMoneyText();
  const day = today();
  if (data.bills.length === 0)
    return (
      <Empty
        icon="cal"
        title="Keep track of fixed costs"
        text="Add rent, insurance or a subscription to see what is still coming."
      >
        <Button
          kind="primary"
          label="Add a bill"
          onPress={() => router.push("/bill/edit")}
        />
      </Empty>
    );
  const totals = billTotals(data.due, data.primary.code);
  const open = data.due.filter((item) => item.state !== "paid");
  const paid = data.due.filter((item) => item.state === "paid");
  const listed = new Set(data.due.map((item) => item.bill.id));
  const rest = data.bills.filter((bill) => !listed.has(bill.id));
  const row = (item: (typeof data.due)[number]) => (
    <Item
      key={item.key}
      icon={iconFor(item.bill.name)}
      title={item.bill.name}
      note={
        item.state === "paid"
          ? friendlyDay(item.date, day)
          : item.state === "late"
            ? `Expected ${relativeDays(item.date, day)}`
            : `${friendlyDay(item.date, day)}, ${relativeDays(item.date, day)}`
      }
      warn={item.state === "late"}
      onPress={() => router.push(`/bill/${item.bill.id}`)}
      end={
        <Money
          weight="600"
          amount={item.amount}
          code={item.currencyCode}
          places={item.bill.decimalPlaces}
        />
      }
    />
  );
  return (
    <>
      {totals ? (
        <Card style={{ padding: 18 }}>
          <T size={15} muted>
            Still to pay
          </T>
          <Money
            size={36}
            weight="700"
            amount={totals.open}
            code={totals.code}
            places={totals.places}
            style={{ marginBottom: 10 }}
          />
          <Bar height={8} ratio={ratioOf(totals.paid, totals.all)} />
          <T size={14} muted style={{ marginTop: 8 }}>
            {money(totals.paid, totals.code, totals.places)} of{" "}
            {money(totals.all, totals.code, totals.places)} paid
          </T>
        </Card>
      ) : null}
      {open.length > 0 ? (
        <>
          <Section title="Coming up" />
          <Card style={{ paddingVertical: 6 }}>{open.map(row)}</Card>
        </>
      ) : null}
      {paid.length > 0 ? (
        <>
          <Section title="Paid" />
          <Card style={{ paddingVertical: 6 }}>{paid.map(row)}</Card>
        </>
      ) : null}
      {rest.length > 0 ? (
        <>
          <Section title="Not this month" />
          <Card style={{ paddingVertical: 6 }}>
            {rest.map((bill) => (
              <Item
                key={bill.id}
                icon={iconFor(bill.name)}
                title={bill.name}
                note={bill.active ? frequencyLabel(bill) : "No longer active"}
                onPress={() => router.push(`/bill/${bill.id}`)}
                end={<Icon name="right" size={18} color={c.muted} />}
              />
            ))}
          </Card>
        </>
      ) : null}
    </>
  );
}

function Goals({ goals }: { goals: readonly PiggyBankRecord[] }) {
  const c = useColors();
  const money = useMoneyText();
  const [moving, setMoving] = useState<PiggyBankRecord | null>(null);
  if (goals.length === 0)
    return (
      <Empty
        icon="star"
        title="Save for something"
        text="A goal sets money apart inside an account, for a trip or a buffer."
      >
        <Button
          kind="primary"
          label="Add a goal"
          onPress={() => router.push("/goal/edit")}
        />
      </Empty>
    );
  const code = goals[0].currencyCode;
  const own = goals.filter((goal) => goal.currencyCode === code);
  return (
    <>
      <View style={{ paddingHorizontal: 4 }}>
        <T size={15} muted>
          Set aside
        </T>
        <Money
          size={30}
          weight="700"
          code={code}
          places={goals[0].decimalPlaces}
          amount={addAmounts(
            own.map((goal) => goal.currentAmount || "0"),
            goals[0].decimalPlaces,
          )}
        />
      </View>
      {goals.map((goal) => {
        const ratio = ratioOf(goal.currentAmount, goal.targetAmount);
        const target = Number(goal.targetAmount) > 0;
        return (
          <Card key={goal.id} style={{ paddingBottom: 10 }}>
            <Press onPress={() => router.push(`/goal/${goal.id}`)}>
              <Row>
                <Tile icon={iconFor(goal.name)} tone={c.accent} />
                <View style={{ flex: 1 }}>
                  <T size={17} weight="700" numberOfLines={1}>
                    {goal.name}
                  </T>
                  <T size={14} muted>
                    {goalNote(goal, money)}
                  </T>
                </View>
                {target ? (
                  <T size={20} weight="700">
                    {Math.floor(ratio * 100)}%
                  </T>
                ) : null}
              </Row>
              {target ? (
                <View style={{ marginTop: 14 }}>
                  <Bar ratio={ratio} height={8} />
                </View>
              ) : null}
            </Press>
            <Row style={{ marginTop: 6 }}>
              <T size={15} muted style={{ flex: 1 }}>
                {money(
                  goal.currentAmount,
                  goal.currencyCode,
                  goal.decimalPlaces,
                  true,
                )}
                {target
                  ? ` of ${money(goal.targetAmount, goal.currencyCode, goal.decimalPlaces, true)}`
                  : " saved"}
              </T>
              <Button
                label="Add money"
                onPress={() => setMoving(goal)}
                style={{
                  minHeight: 44,
                  borderRadius: 99,
                  paddingHorizontal: 14,
                }}
              />
            </Row>
          </Card>
        );
      })}
      <MoveMoney goal={moving} onClose={() => setMoving(null)} />
    </>
  );
}
