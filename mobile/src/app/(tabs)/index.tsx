import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import {
  absolute,
  addAmounts,
  negate,
} from "../../../../src/lib/finance/decimal.ts";
import {
  friendlyDay,
  longDay,
  relativeDays,
  resolvePeriod,
} from "../../../../src/lib/period.ts";
import { useToday } from "@/lib/loaders";
import { budgetCurrency, budgetTotal, ratioOf } from "@/lib/plan";
import { changeSettings, useSettings } from "@/lib/settings";
import { today } from "@/lib/today";
import { useSession } from "@/lib/session";
import { useColors } from "@/theme";
import { FeedList } from "@/ui/feed";
import { Icon, iconFor } from "@/ui/icon";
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
  T,
  useMoneyText,
} from "@/ui/kit";
import { Loaded, Screen, StaleNote } from "@/ui/screen";
import { WaitingList } from "@/screens/waiting";
import { CategoryPicker } from "@/screens/category-picker";

type Data = NonNullable<ReturnType<typeof useToday>["data"]>;

export default function Today() {
  const c = useColors();
  const session = useSession();
  const read = useToday();
  return (
    <Screen reads={[read]}>
      <Head title="Today">
        <IconButton
          icon="search"
          label="Search transactions"
          onPress={() =>
            router.navigate({
              pathname: "/activity",
              params: { search: String(Date.now()) },
            })
          }
        />
        <Press
          onPress={() => router.push("/more")}
          accessibilityLabel="Settings and tools"
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: c.raised,
          }}
        >
          <T weight="700" maxFontSizeMultiplier={1.2}>
            {(session?.email[0] ?? "F").toUpperCase()}
          </T>
        </Press>
      </Head>
      <StaleNote reads={[read]} />
      <WaitingList />
      <Loaded read={read}>
        {(data) =>
          data.empty ? (
            <Empty
              icon="wallet"
              title="Add your first account"
              text="Start with the account you pay from, and what is on it today."
            >
              <Button
                kind="primary"
                label="Add an account"
                onPress={() => router.push("/account/edit")}
              />
            </Empty>
          ) : (
            <Content data={data} />
          )
        }
      </Loaded>
    </Screen>
  );
}

function Content({ data }: { data: Data }) {
  const [sorting, setSorting] = useState<string | null>(null);
  const c = useColors();
  const money = useMoneyText();
  const day = today();
  const over = data.budgets.filter((line) => line.left?.startsWith("-"));
  const bills = data.bills.filter(
    (bill) => bill.state === "late" || bill.state === "due",
  );
  const needs = data.unsorted.items.length + over.length + bills.length;
  return (
    <>
      <LeftToSpend data={data} />
      <Section title="Needs you" />
      <Card style={{ paddingVertical: 6 }}>
        {data.unsorted.items.map((item) => (
          <Item
            key={item.id}
            icon={iconFor(item.title, item.type)}
            title={item.party || item.title}
            note={`No category yet · ${friendlyDay(item.date, day)}`}
            warn
            onPress={() => setSorting(item.id)}
            end={
              <Money
                weight="600"
                amount={item.amount}
                code={item.currencyCode}
                places={item.decimalPlaces}
              />
            }
          />
        ))}
        {data.unsorted.total > data.unsorted.items.length ? (
          <Item
            icon="tag"
            title={`${data.unsorted.total - data.unsorted.items.length} more without a category`}
            onPress={() =>
              router.navigate({
                pathname: "/activity",
                params: { sort: String(Date.now()) },
              })
            }
            end={<Icon name="right" size={18} color={c.muted} />}
          />
        ) : null}
        {over.map((line) => (
          <Item
            key={line.budget.id}
            icon={iconFor(line.budget.name)}
            title={line.budget.name}
            note={`${money(absolute(line.left ?? "0"), line.currencyCode, line.decimalPlaces)} over its limit`}
            warn
            onPress={() => router.push(`/budget/${line.budget.id}`)}
            end={<Icon name="right" size={18} color={c.muted} />}
          />
        ))}
        {bills.map((bill) => (
          <Item
            key={bill.key}
            icon={iconFor(bill.bill.name)}
            title={bill.bill.name}
            note={
              bill.state === "late"
                ? `Expected ${relativeDays(bill.date, day)}`
                : `Due ${relativeDays(bill.date, day)}`
            }
            warn={bill.state === "late"}
            onPress={() => router.push(`/bill/${bill.bill.id}`)}
            end={
              <Money
                weight="600"
                amount={bill.amount}
                code={bill.currencyCode}
                places={bill.bill.decimalPlaces}
              />
            }
          />
        ))}
        {needs === 0 ? (
          <Item
            icon="check"
            tone={c.accent}
            title="All sorted"
            note="No bills this week and every payment has a category."
          />
        ) : null}
      </Card>
      <Section
        title="Latest"
        action="See all"
        onAction={() => router.navigate("/activity")}
      />
      <Card style={{ paddingVertical: 6 }}>
        {data.recent.length > 0 ? (
          <FeedList items={data.recent} />
        ) : (
          <Item
            icon="plus"
            tone={c.accent}
            title="Nothing yet this month"
            note="Add your first payment"
            onPress={() => router.push("/add")}
          />
        )}
      </Card>
      <CategoryPicker
        ids={sorting ? [sorting] : null}
        onClose={() => setSorting(null)}
      />
    </>
  );
}

function LeftToSpend({ data }: { data: Data }) {
  const c = useColors();
  const money = useMoneyText();
  const { hideAmounts } = useSettings();
  const day = today();
  const month = resolvePeriod(undefined, day);
  const total = budgetTotal(
    data.budgets,
    budgetCurrency(data.budgets, data.primary.code),
    month,
    day,
  );
  const { code, decimalPlaces } = data.primary;
  const own = data.totals[code] ?? {};
  const spent = absolute(own.spent ?? "0");
  const over = total?.left.startsWith("-");
  const shown = total
    ? { amount: total.left, code: total.code, places: total.places }
    : {
        amount: addAmounts([own.earned ?? "0", negate(spent)], decimalPlaces),
        code,
        places: decimalPlaces,
      };
  return (
    <Press
      onPress={() => changeSettings({ hideAmounts: !hideAmounts })}
      accessibilityHint={hideAmounts ? "Shows amounts" : "Hides amounts"}
    >
      <Card style={{ padding: 20 }}>
        <Row>
          <T size={15} muted style={{ flex: 1 }}>
            {total ? "Left to spend this month" : "In minus out this month"}
          </T>
          <Icon name="eye" size={18} color={hideAmounts ? c.accent : c.muted} />
        </Row>
        <Money
          size={46}
          weight="700"
          adjustsFontSizeToFit
          numberOfLines={1}
          {...shown}
          color={over ? c.bad : c.ink}
          style={{ marginTop: 4 }}
        />
        {total ? (
          <>
            <T
              size={15}
              weight="600"
              color={over ? c.bad : c.accent}
              style={{ marginBottom: 14 }}
            >
              {total.perDay
                ? `${money(total.perDay, total.code, total.places)} a day until ${longDay(month.end).replace(/ \d{4}$/, "")}`
                : over
                  ? "More went out than you planned"
                  : "Everything you planned is spent"}
            </T>
            <Bar
              height={10}
              ratio={ratioOf(total.spent, total.limit)}
              tone={over ? c.bad : undefined}
            />
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "space-between",
                marginTop: 10,
              }}
            >
              <T size={14} muted>
                {money(total.spent, total.code, total.places)} spent
              </T>
              <T size={14} muted>
                {money(total.limit, total.code, total.places)} budgeted
              </T>
            </View>
          </>
        ) : (
          <T size={14} muted style={{ marginTop: 6 }}>
            {money(own.earned ?? "0", code, decimalPlaces)} in,{" "}
            {money(spent, code, decimalPlaces)} out. Set limits under Plan to
            see what is left.
          </T>
        )}
      </Card>
    </Press>
  );
}
