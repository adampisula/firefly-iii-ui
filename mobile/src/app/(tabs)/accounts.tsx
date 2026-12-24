import { router } from "expo-router";
import {
  accountTypeLabel,
  type AccountRecord,
} from "../../../../src/features/accounts/service.ts";
import { useAccounts } from "@/lib/loaders";
import type { IconName } from "@/ui/icon";
import {
  Button,
  Card,
  Empty,
  Head,
  IconButton,
  Item,
  Money,
  Section,
  T,
} from "@/ui/kit";
import { Loaded, Screen, StaleNote } from "@/ui/screen";
import { View } from "react-native";

const ICONS: Readonly<Record<string, IconName>> = {
  savingAsset: "shield",
  ccAsset: "copy",
  mortgage: "house",
};

export default function Accounts() {
  const read = useAccounts();
  return (
    <Screen reads={[read]}>
      <Head title="Accounts">
        <IconButton
          icon="plus"
          label="Add account"
          onPress={() => router.push("/account/edit")}
        />
      </Head>
      <StaleNote reads={[read]} />
      <Loaded read={read}>
        {({ accounts, totals, primary }) => {
          const active = accounts.filter((account) => account.active);
          if (accounts.length === 0)
            return (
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
            );
          // A card or loan is money you owe, whatever Firefly calls it.
          const owed = active.filter(
            (account) =>
              account.role === "ccAsset" ||
              (account.type === "liability" &&
                account.liabilityDirection !== "credit"),
          );
          const have = active.filter((account) => !owed.includes(account));
          const old = accounts.filter((account) => !account.active);
          const worth = Object.entries(totals).flatMap(([code, own]) =>
            own["net-worth"] ? [{ code, amount: own["net-worth"] }] : [],
          );
          const places = (code: string) =>
            accounts.find((account) => account.currencyCode === code)
              ?.decimalPlaces ?? primary.decimalPlaces;
          const main =
            worth.find((item) => item.code === primary.code) ?? worth[0];
          return (
            <>
              {main ? (
                <View style={{ paddingHorizontal: 4 }}>
                  <T size={15} muted>
                    Net worth
                  </T>
                  <Money
                    size={38}
                    weight="700"
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    amount={main.amount}
                    code={main.code}
                    places={places(main.code)}
                  />
                  {worth
                    .filter((item) => item !== main)
                    .map((item) => (
                      <Money
                        key={item.code}
                        muted
                        amount={item.amount}
                        code={item.code}
                        places={places(item.code)}
                      />
                    ))}
                </View>
              ) : null}
              <Group title="Money you have" accounts={have} />
              <Group title="Money you owe" accounts={owed} />
              <Group title="No longer used" accounts={old} />
            </>
          );
        }}
      </Loaded>
    </Screen>
  );
}

function Group({
  title,
  accounts,
}: {
  title: string;
  accounts: readonly AccountRecord[];
}) {
  if (accounts.length === 0) return null;
  return (
    <>
      <Section title={title} />
      <Card style={{ paddingVertical: 6 }}>
        {accounts.map((account) => (
          <Item
            key={account.id}
            icon={
              ICONS[account.role ?? account.liabilityType ?? ""] ?? "wallet"
            }
            title={account.name}
            note={accountTypeLabel(account)}
            onPress={() => router.push(`/account/${account.id}`)}
            end={
              <Money
                weight="600"
                amount={account.currentBalance}
                code={account.currencyCode}
                places={account.decimalPlaces}
              />
            }
          />
        ))}
      </Card>
    </>
  );
}
