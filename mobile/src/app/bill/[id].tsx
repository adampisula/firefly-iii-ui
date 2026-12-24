import { router, useLocalSearchParams } from "expo-router";
import {
  frequencyLabel,
  getBill,
  getBillRelated,
} from "../../../../src/features/subscriptions/service.ts";
import { toFeed } from "../../../../src/features/transactions/query.ts";
import {
  friendlyDay,
  longDay,
  relativeDays,
} from "../../../../src/lib/period.ts";
import { tidyAmount } from "../../../../src/lib/finance/decimal.ts";
import { useRead } from "@/lib/query";
import { today } from "@/lib/today";
import { FeedList } from "@/ui/feed";
import {
  Button,
  Card,
  Fact,
  IconButton,
  Section,
  SubHead,
  T,
  useMoneyText,
} from "@/ui/kit";
import { Loaded, Screen, StaleNote } from "@/ui/screen";

export default function Bill() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const money = useMoneyText();
  const read = useRead(["bill", id], (client) => getBill(client, id));
  const related = useRead(["bill", id, "related"], (client) =>
    getBillRelated(client, id),
  );
  return (
    <Screen reads={[read, related]}>
      <SubHead title={read.data?.name ?? "Bill"}>
        <IconButton
          bare
          icon="edit"
          label="Edit bill"
          onPress={() =>
            router.push({ pathname: "/bill/edit", params: { id } })
          }
        />
      </SubHead>
      <StaleNote reads={[read]} />
      <Loaded read={read}>
        {(bill) =>
          bill ? (
            <>
              <Card style={{ paddingVertical: 4 }}>
                <Fact first label="Amount">
                  {bill.amountMin === bill.amountMax
                    ? money(
                        bill.amountMin,
                        bill.currencyCode,
                        bill.decimalPlaces,
                      )
                    : `${money(bill.amountMin, bill.currencyCode, bill.decimalPlaces)} to ${money(bill.amountMax, bill.currencyCode, bill.decimalPlaces)}`}
                </Fact>
                <Fact label="How often">{frequencyLabel(bill)}</Fact>
                {bill.nextExpectedMatch && bill.active ? (
                  <Fact label="Next">
                    {`${friendlyDay(bill.nextExpectedMatch, today())}, ${relativeDays(bill.nextExpectedMatch, today())}`}
                  </Fact>
                ) : null}
                {bill.endDate ? (
                  <Fact label="Ends">{longDay(bill.endDate)}</Fact>
                ) : null}
                {bill.active ? null : <Fact label="Status">Not active</Fact>}
                {bill.notes ? <Fact label="Notes">{bill.notes}</Fact> : null}
              </Card>
              <Button
                icon="plus"
                label="Add a payment"
                onPress={() =>
                  router.push({
                    pathname: "/add",
                    params: {
                      payee: bill.name,
                      billId: bill.id,
                      amount:
                        bill.amountMin === bill.amountMax
                          ? tidyAmount(bill.amountMin)
                          : "",
                    },
                  })
                }
              />
            </>
          ) : (
            <T muted>This bill no longer exists.</T>
          )
        }
      </Loaded>
      <Section title="Payments" />
      <Loaded read={related}>
        {(data) => {
          const { items } = toFeed(data.transactions);
          return (
            <Card style={{ paddingVertical: 6 }}>
              {items.length > 0 ? (
                <FeedList items={items} />
              ) : (
                <T muted style={{ paddingVertical: 12 }}>
                  No payments yet. A rule can link them for you, or choose the
                  bill under More when you add one.
                </T>
              )}
            </Card>
          );
        }}
      </Loaded>
    </Screen>
  );
}
