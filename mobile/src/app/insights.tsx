import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import {
  breakdownRows,
  GROUPINGS,
  loadBreakdown,
  total,
  type Side,
} from "../../../src/features/analysis/breakdown.ts";
import {
  getPrimaryCurrency,
  loadMonths,
} from "../../../src/features/analysis/months.ts";
import {
  absolute,
  addAmounts,
  negate,
} from "../../../src/lib/finance/decimal.ts";
import {
  monthsEnding,
  resolvePeriod,
  shiftPeriod,
  shortMonth,
  type Period,
} from "../../../src/lib/period.ts";
import { useRead } from "@/lib/query";
import { today } from "@/lib/today";
import { useColors } from "@/theme";
import {
  Bar,
  Card,
  Chip,
  Press,
  Row,
  Money,
  Section,
  Segments,
  SubHead,
  T,
  useMoneyText,
} from "@/ui/kit";
import { MonthButton } from "@/ui/month";
import { Loaded, Screen, StaleNote } from "@/ui/screen";

const KIND = { expense: "spent", income: "earned" } as const;

export default function Insights() {
  const c = useColors();
  const money = useMoneyText();
  const day = today();
  const [month, setMonth] = useState<Period>(() =>
    resolvePeriod(undefined, day),
  );
  const [side, setSide] = useState<Side>("expense");
  const [by, setBy] = useState("category");
  const groupings = GROUPINGS.filter((item) => item.operation[side]);
  const grouping = groupings.find((item) => item.key === by) ?? groupings[0];
  const before = shiftPeriod(month, -1, day) as Period;

  const trend = useRead(
    ["trend", month.key],
    async (client) => {
      const [primary, months] = await Promise.all([
        getPrimaryCurrency(client),
        loadMonths(client, monthsEnding(month, 6, day), day),
      ]);
      return { primary, months };
    },
    { keep: true },
  );
  const parts = useRead(
    ["breakdown", month.key, side, grouping.key],
    async (client) => {
      const [now, then] = await Promise.all([
        loadBreakdown(client, grouping, side, month),
        loadBreakdown(client, grouping, side, before),
      ]);
      return { now, then };
    },
  );

  const primary = trend.data?.primary;
  const codes = [
    ...new Set(
      (trend.data?.months ?? []).flatMap((item) =>
        Object.keys(item.byCurrency),
      ),
    ),
  ];
  const [chosen, setChosen] = useState("");
  const code = chosen || primary?.code || "EUR";
  const places = primary?.code === code ? primary.decimalPlaces : 2;
  const values = (trend.data?.months ?? []).map((item) => ({
    period: item.period,
    amount: absolute(item.byCurrency[code]?.[KIND[side]] ?? "0"),
  }));
  const top = Math.max(1, ...values.map((item) => Number(item.amount)));
  const now = values[values.length - 1]?.amount ?? "0";
  const last = values[values.length - 2]?.amount ?? "0";
  const gap = addAmounts([now, negate(last)], places);
  const rows = parts.data
    ? breakdownRows(parts.data.now, parts.data.then, code)
    : [];
  const all = total(rows, places);
  const name = month.label.split(" ")[0];
  const verb = side === "expense" ? "Spent" : "Came in";

  return (
    <Screen reads={[trend, parts]}>
      <SubHead title="Insights" />
      <Row>
        <View style={{ flex: 1 }}>
          <Segments<Side>
            options={[
              { value: "expense", label: "Out" },
              { value: "income", label: "In" },
            ]}
            value={side}
            onChange={setSide}
          />
        </View>
        <MonthButton period={month} onChange={setMonth} ahead={0} />
      </Row>
      <StaleNote reads={[trend]} />
      {codes.length > 1 ? (
        <Row style={{ gap: 8, flexWrap: "wrap" }}>
          {codes.map((item) => (
            <Chip
              key={item}
              label={item}
              on={item === code}
              onPress={() => setChosen(item)}
            />
          ))}
        </Row>
      ) : null}
      <Loaded read={trend}>
        {() => (
          <Card style={{ padding: 18 }}>
            <T size={15} muted>
              {verb} in {name}
              {month.current ? " so far" : ""}
            </T>
            <Money
              size={34}
              weight="700"
              amount={now}
              code={code}
              places={places}
              numberOfLines={1}
              adjustsFontSizeToFit
            />
            <T size={15} muted style={{ marginBottom: 16 }}>
              {/[1-9]/.test(gap)
                ? `${money(absolute(gap), code, places)} ${gap.startsWith("-") ? "less" : "more"} than ${month.current ? "all of " : ""}${before.label.split(" ")[0]}`
                : `The same as ${before.label.split(" ")[0]}`}
            </T>
            <View
              style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}
            >
              {values.map((item) => {
                const on = item.period.key === month.key;
                return (
                  <Press
                    key={item.period.key}
                    onPress={() => setMonth(item.period)}
                    accessibilityLabel={`${item.period.label}, ${money(item.amount, code, places)}`}
                    accessibilityState={{ selected: on }}
                    style={{ flex: 1, alignItems: "center", gap: 6 }}
                  >
                    <View
                      style={{
                        width: 26,
                        height: Math.max(3, (Number(item.amount) / top) * 120),
                        borderTopLeftRadius: 5,
                        borderTopRightRadius: 5,
                        backgroundColor: on ? c.accent : c.line,
                      }}
                    />
                    <T
                      size={14}
                      color={on ? c.ink : c.muted}
                      maxFontSizeMultiplier={1.2}
                    >
                      {shortMonth(item.period.start)}
                    </T>
                  </Press>
                );
              })}
            </View>
          </Card>
        )}
      </Loaded>
      <Section
        title={side === "expense" ? "Where it went" : "Where it came from"}
      />
      <Row style={{ gap: 8, flexWrap: "wrap" }}>
        {groupings.map((item) => (
          <Chip
            key={item.key}
            label={
              item.key === "party" && side === "income" ? "Payer" : item.label
            }
            on={item.key === grouping.key}
            onPress={() => setBy(item.key)}
          />
        ))}
      </Row>
      <Loaded read={parts}>
        {() => (
          <Card style={{ paddingVertical: 8 }}>
            {rows.length === 0 ? (
              <T muted style={{ paddingVertical: 10 }}>
                Nothing in {month.label}.
              </T>
            ) : (
              rows.map((row) => {
                const target =
                  grouping.key === "party" || grouping.key === "account"
                    ? row.id
                      ? { accountId: row.id }
                      : null
                    : row.id
                      ? { [grouping.key]: row.name }
                      : grouping.key === "category" || grouping.key === "budget"
                        ? { [grouping.key]: "none" }
                        : null;
                return (
                  <Press
                    key={`${row.id}${row.name}`}
                    accessibilityRole={target ? "button" : "text"}
                    onPress={() =>
                      target &&
                      router.navigate({
                        pathname: "/activity",
                        params: {
                          category: "",
                          budget: "",
                          tag: "",
                          accountId: "",
                          ...target,
                          month: month.key,
                          at: String(Date.now()),
                        },
                      })
                    }
                    style={{ paddingVertical: 8, gap: 6 }}
                  >
                    <Row>
                      <T weight="600" style={{ flex: 1 }} numberOfLines={1}>
                        {row.name}
                      </T>
                      <Money
                        weight="600"
                        amount={row.amount}
                        code={code}
                        places={places}
                      />
                    </Row>
                    <Bar ratio={Number(row.amount) / Number(rows[0].amount)} />
                    <T size={14} muted>
                      {Math.round((Number(row.amount) / Number(all)) * 100)}%
                      {row.before
                        ? ` · ${money(row.before, code, places)} in ${before.label.split(" ")[0]}`
                        : ""}
                    </T>
                  </Press>
                );
              })
            )}
          </Card>
        )}
      </Loaded>
    </Screen>
  );
}
