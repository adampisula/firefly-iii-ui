import { router, useLocalSearchParams } from "expo-router";
import {
  accountTypeLabel,
  getAccount,
} from "../../../../src/features/accounts/service.ts";
import { loadAccountFeed } from "../../../../src/features/transactions/query.ts";
import { friendlyDay, resolvePeriod } from "../../../../src/lib/period.ts";
import { useRead } from "@/lib/query";
import { today } from "@/lib/today";
import { FeedRow, useDays } from "@/ui/feed";
import { Button, Card, IconButton, Money, Row, SubHead, T } from "@/ui/kit";
import { Loaded, Screen, StaleNote } from "@/ui/screen";
import { View } from "react-native";

export default function Account() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const read = useRead(["account", id], (client) => getAccount(client, id));
  const feed = useRead(["account", id, "feed"], (client) =>
    loadAccountFeed(client, id, resolvePeriod("all", today()), 1, 50),
  );
  const days = useDays(feed.data?.items ?? []);
  const account = read.data;
  const own = account?.type === "asset" || account?.type === "liability";
  return (
    <Screen reads={[read, feed]}>
      <SubHead title={account?.name ?? "Account"}>
        {own ? (
          <IconButton
            bare
            icon="edit"
            label="Edit account"
            onPress={() =>
              router.push({ pathname: "/account/edit", params: { id } })
            }
          />
        ) : null}
      </SubHead>
      <StaleNote reads={[read]} />
      <Loaded read={read}>
        {(data) =>
          data ? (
            <>
              <View style={{ alignItems: "center", marginVertical: 6 }}>
                <T size={15} muted>
                  {accountTypeLabel(data)}
                </T>
                <Money
                  size={44}
                  weight="700"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  amount={data.currentBalance}
                  code={data.currencyCode}
                  places={data.decimalPlaces}
                />
                {data.iban ? (
                  <T size={14} muted selectable>
                    {data.iban}
                  </T>
                ) : null}
              </View>
              {own ? (
                <Row>
                  <Button
                    icon="check"
                    label="Check statement"
                    style={{ flex: 1 }}
                    onPress={() => router.push(`/check/${id}`)}
                  />
                  <Button
                    icon="plus"
                    label="Add"
                    onPress={() =>
                      router.push({
                        pathname: "/add",
                        params: { accountId: id },
                      })
                    }
                  />
                </Row>
              ) : null}
            </>
          ) : (
            <T muted>This account no longer exists.</T>
          )
        }
      </Loaded>
      <Loaded read={feed}>
        {(data) => (
          <>
            {days.map((day) => (
              <View key={day.date} style={{ gap: 6 }}>
                <T accessibilityRole="header" size={15} weight="700">
                  {friendlyDay(day.date, today())}
                </T>
                <Card style={{ paddingVertical: 4 }}>
                  {day.items.map((item) => (
                    <FeedRow key={item.id} item={item} />
                  ))}
                </Card>
              </View>
            ))}
            {data.items.length === 0 ? (
              <Card>
                <T muted>No transactions yet.</T>
              </Card>
            ) : null}
            {data.total > data.items.length ? (
              <Button
                label={`All ${data.total} transactions`}
                onPress={() =>
                  router.navigate({
                    pathname: "/activity",
                    params: {
                      accountId: id,
                      month: "all",
                      at: String(Date.now()),
                    },
                  })
                }
              />
            ) : null}
          </>
        )}
      </Loaded>
    </Screen>
  );
}
