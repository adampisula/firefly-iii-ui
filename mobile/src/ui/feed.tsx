import { useMemo, type ReactNode } from "react";
import { router } from "expo-router";
import { View } from "react-native";
import type { FeedItem } from "../../../src/features/transactions/feed.ts";
import { addAmounts } from "../../../src/lib/finance/decimal.ts";
import { longDay } from "../../../src/lib/period.ts";
import { spokenAmount } from "../lib/money";
import { useSettings } from "../lib/settings";
import { useColors } from "../theme";
import { iconFor } from "./icon";
import { Item, Money } from "./kit";

export function noteFor(item: FeedItem): { note: string; warn: boolean } {
  if (item.type === "transfer") return { note: item.party, warn: false };
  if (item.type === "withdrawal" || item.type === "deposit")
    return item.category || item.splits > 1
      ? {
          note: [item.category ?? `Split in ${item.splits}`, item.account]
            .filter(Boolean)
            .join(" · "),
          warn: false,
        }
      : { note: "Choose a category", warn: true };
  return { note: item.account, warn: false };
}

export function FeedRow({
  item,
  onPress,
  onLongPress,
  selected,
  end,
}: {
  item: FeedItem;
  onPress?: () => void;
  onLongPress?: () => void;
  selected?: boolean;
  end?: ReactNode;
}) {
  const c = useColors();
  const { hideAmounts } = useSettings();
  const { note, warn } = noteFor(item);
  const income = item.type === "deposit";
  const title =
    item.type === "transfer" || item.splits > 1 ? item.title : item.party;
  return (
    <Item
      icon={iconFor(item.category ?? item.title, item.type)}
      title={title || item.title}
      note={note}
      warn={warn}
      selected={selected}
      label={[
        hideAmounts
          ? ""
          : spokenAmount(item.amount, item.currencyCode, item.decimalPlaces),
        title,
        note,
        longDay(item.date),
      ]
        .filter(Boolean)
        .join(", ")}
      onPress={onPress ?? (() => router.push(`/transaction/${item.id}`))}
      onLongPress={onLongPress}
      end={
        end ?? (
          <Money
            weight="600"
            amount={item.amount}
            code={item.currencyCode}
            places={item.decimalPlaces}
            plus={income}
            color={income ? c.accent : c.ink}
          />
        )
      }
    />
  );
}

export interface FeedDay {
  date: string;
  items: FeedItem[];
  /** Money in minus money out; null when currencies are mixed. */
  sum: { amount: string; code: string; places: number } | null;
}

export function byDay(items: readonly FeedItem[]): FeedDay[] {
  const days = new Map<string, FeedItem[]>();
  for (const item of items)
    days.set(item.date, [...(days.get(item.date) ?? []), item]);
  return [...days].map(([date, own]) => {
    const counted = own.filter((item) => item.type !== "transfer");
    const codes = new Set(counted.map((item) => item.currencyCode));
    const first = counted[0];
    return {
      date,
      items: own,
      sum:
        first && codes.size === 1
          ? {
              amount: addAmounts(
                counted.map((item) => item.amount),
                first.decimalPlaces,
              ),
              code: first.currencyCode,
              places: first.decimalPlaces,
            }
          : null,
    };
  });
}
export const useDays = (items: readonly FeedItem[]) =>
  useMemo(() => byDay(items), [items]);

export const FeedList = ({ items }: { items: readonly FeedItem[] }) => (
  <View>
    {items.map((item) => (
      <FeedRow key={item.id} item={item} />
    ))}
  </View>
);
