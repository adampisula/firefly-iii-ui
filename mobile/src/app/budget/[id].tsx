import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  getBudget,
  validateBudgetLimitDraft,
  type BudgetLimit,
} from "../../../../src/features/budgets/service.ts";
import {
  loadFeed,
  NO_FILTERS,
} from "../../../../src/features/transactions/query.ts";
import { absolute, tidyAmount } from "../../../../src/lib/finance/decimal.ts";
import { requireValid } from "../../../../src/lib/forms.ts";
import { resolvePeriod, type Period } from "../../../../src/lib/period.ts";
import { useBudgets } from "@/lib/loaders";
import { amountOf } from "@/lib/numbers";
import { useChange, useRead } from "@/lib/query";
import { today } from "@/lib/today";
import { useColors } from "@/theme";
import { AmountField } from "@/ui/fields";
import { FeedList } from "@/ui/feed";
import {
  Bar,
  Button,
  Card,
  IconButton,
  Money,
  Section,
  SubHead,
  T,
  useMoneyText,
} from "@/ui/kit";
import { MonthButton } from "@/ui/month";
import { Loaded, Screen, StaleNote } from "@/ui/screen";
import { Sheet } from "@/ui/sheet";

export default function Budget() {
  const params = useLocalSearchParams<{ id: string; month?: string }>();
  const c = useColors();
  const money = useMoneyText();
  const [month, setMonth] = useState<Period>(() =>
    resolvePeriod(params.month, today()),
  );
  const [editing, setEditing] = useState(false);
  const read = useBudgets(month);
  const line = read.data?.lines.find((item) => item.budget.id === params.id);
  const budget = useRead(["budget", params.id], (client) =>
    getBudget(client, params.id),
  );
  const name = budget.data?.name ?? line?.budget.name ?? "";
  const feed = useRead(
    ["budget", params.id, "feed", month.key],
    (client) => loadFeed(client, { ...NO_FILTERS, budget: name }, month, 1, 50),
    { enabled: Boolean(name) },
  );
  const over = line?.left?.startsWith("-");
  return (
    <Screen reads={[read, feed]}>
      <SubHead title={name || "Budget"}>
        <IconButton
          bare
          icon="edit"
          label="Edit budget"
          onPress={() =>
            router.push({ pathname: "/budget/edit", params: { id: params.id } })
          }
        />
      </SubHead>
      <StaleNote reads={[read]} />
      <MonthButton period={month} onChange={setMonth} ahead={3} />
      <Loaded read={read}>
        {() => (
          <Card style={{ padding: 18, gap: 8 }}>
            {line?.limit && line.left ? (
              <>
                <T size={15} muted>
                  {over ? "Over the limit" : "Left"}
                </T>
                <Money
                  size={36}
                  weight="700"
                  amount={absolute(line.left)}
                  code={line.currencyCode}
                  places={line.decimalPlaces}
                  color={over ? c.bad : c.ink}
                />
                <Bar
                  height={8}
                  ratio={line.ratio ?? 0}
                  tone={over ? c.bad : undefined}
                />
                <T size={15} muted>
                  {money(line.spent, line.currencyCode, line.decimalPlaces)} of{" "}
                  {money(
                    line.limit.amount,
                    line.currencyCode,
                    line.decimalPlaces,
                  )}{" "}
                  spent
                </T>
              </>
            ) : (
              <T muted>There is no limit for {month.label} yet.</T>
            )}
            <Button
              label={line?.limit ? "Change limit" : "Set a limit"}
              onPress={() => setEditing(true)}
              style={{ marginTop: 6 }}
            />
          </Card>
        )}
      </Loaded>
      <Section title="Spent on" />
      <Loaded read={feed}>
        {(data) => (
          <Card style={{ paddingVertical: 6 }}>
            {data.items.length > 0 ? (
              <FeedList items={data.items} />
            ) : (
              <T muted style={{ paddingVertical: 12 }}>
                Nothing in {month.label}.
              </T>
            )}
          </Card>
        )}
      </Loaded>
      {(feed.data?.total ?? 0) > 50 ? (
        <Button
          label={`All ${feed.data?.total}`}
          onPress={() =>
            router.navigate({
              pathname: "/activity",
              params: {
                budget: name,
                month: month.key,
                at: String(Date.now()),
              },
            })
          }
        />
      ) : null}
      <Sheet
        open={editing}
        onClose={() => setEditing(false)}
        title={`Limit for ${month.label}`}
      >
        {read.data && editing ? (
          <LimitForm
            budgetId={params.id}
            month={month}
            limit={line?.limit ?? null}
            code={line?.currencyCode || read.data.primary.code}
            onDone={() => setEditing(false)}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}

function LimitForm({
  budgetId,
  month,
  limit,
  code,
  onDone,
}: {
  budgetId: string;
  month: Period;
  limit: BudgetLimit | null;
  code: string;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState(limit ? tidyAmount(limit.amount) : "");
  const { run, busy, errors } = useChange();
  const save = () =>
    run(async (client) => {
      const draft = {
        start: limit?.start ?? month.start,
        end: limit?.end ?? month.end,
        amount: amountOf(amount),
        currencyCode: code,
      };
      requireValid(validateBudgetLimitDraft(draft));
      const body = {
        start: draft.start,
        end: draft.end,
        amount: draft.amount,
        currency_code: draft.currencyCode,
      };
      await (limit
        ? client.request("budgets.limits.update", {
            pathParameters: { budget: budgetId, budgetLimit: limit.id },
            body,
          })
        : client.request("budgets.limits.store", {
            pathParameters: { budget: budgetId },
            body,
          }));
    }, "Limit saved");
  const drop = () =>
    run(
      (client) =>
        client.request("budgets.limits.delete", {
          pathParameters: { budget: budgetId, budgetLimit: limit?.id ?? "" },
        }),
      "Limit removed",
    );
  const finish = (result: { ok: boolean }) => {
    if (result.ok) onDone();
  };
  return (
    <>
      <AmountField
        label={`Amount in ${code}`}
        value={amount}
        onChange={setAmount}
        error={errors.amount}
        autoFocus
      />
      <Button
        kind="primary"
        label="Save limit"
        busy={busy}
        onPress={() => void save().then(finish)}
      />
      {limit ? (
        <Button
          kind="danger"
          label="Remove limit"
          onPress={() => void drop().then(finish)}
        />
      ) : null}
    </>
  );
}
