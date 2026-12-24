import { router } from "expo-router";
import {
  listRecurrences,
  recurrenceParties,
  repeatLabel,
} from "../../../src/features/recurrences/service.ts";
import { friendlyDay } from "../../../src/lib/period.ts";
import { negate } from "../../../src/lib/finance/decimal.ts";
import { useRead } from "@/lib/query";
import { today } from "@/lib/today";
import { iconFor } from "@/ui/icon";
import {
  Button,
  Card,
  Empty,
  IconButton,
  Item,
  Money,
  SubHead,
  T,
} from "@/ui/kit";
import { Loaded, Screen, StaleNote } from "@/ui/screen";

export default function Recurring() {
  const read = useRead(["recurring"], listRecurrences, { keep: true });
  return (
    <Screen reads={[read]}>
      <SubHead title="Recurring">
        <IconButton
          bare
          icon="plus"
          label="Add a recurring transaction"
          onPress={() => router.push("/recurring/edit")}
        />
      </SubHead>
      <StaleNote reads={[read]} />
      <T muted>Firefly makes these transactions by itself on the day.</T>
      <Loaded read={read}>
        {(list) =>
          list.length === 0 ? (
            <Empty
              icon="repeat"
              title="Things that always come back"
              text="For example your salary, or money you move to savings each month."
            >
              <Button
                kind="primary"
                label="Add one"
                onPress={() => router.push("/recurring/edit")}
              />
            </Empty>
          ) : (
            <Card style={{ paddingVertical: 6 }}>
              {list.map((item) => {
                const first = item.transactions[0];
                const next = item.upcoming.find((date) => date >= today());
                return (
                  <Item
                    key={item.id}
                    icon={iconFor(first?.categoryName ?? item.title, item.type)}
                    title={item.title}
                    note={`${
                      item.active
                        ? next
                          ? `${friendlyDay(next, today())} · ${repeatLabel(item)}`
                          : repeatLabel(item)
                        : "Paused"
                    } · ${recurrenceParties(item)}`}
                    onPress={() =>
                      router.push({
                        pathname: "/recurring/edit",
                        params: { id: item.id },
                      })
                    }
                    end={
                      first ? (
                        <Money
                          weight="600"
                          amount={
                            item.type === "withdrawal"
                              ? negate(first.amount)
                              : first.amount
                          }
                          code={first.currencyCode}
                          places={first.decimalPlaces}
                        />
                      ) : undefined
                    }
                  />
                );
              })}
            </Card>
          )
        }
      </Loaded>
    </Screen>
  );
}
