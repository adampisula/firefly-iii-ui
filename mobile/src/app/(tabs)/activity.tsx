import { useInfiniteQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  View,
} from "react-native";
import Swipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { FeedItem } from "../../../../src/features/transactions/feed.ts";
import {
  loadFeed,
  NO_FILTERS,
  type FeedFilters,
} from "../../../../src/features/transactions/query.ts";
import {
  friendlyDay,
  resolvePeriod,
  type Period,
} from "../../../../src/lib/period.ts";
import { api } from "@/lib/client";
import { useChoices, useToday } from "@/lib/loaders";
import { removeTransactions, useHidden } from "@/lib/remove";
import { useSession } from "@/lib/session";
import { today } from "@/lib/today";
import { CategoryPicker } from "@/screens/category-picker";
import { useColors } from "@/theme";
import { Select } from "@/ui/fields";
import { FeedRow, useDays, type FeedDay } from "@/ui/feed";
import { Icon } from "@/ui/icon";
import { Button, Chip, Empty, Head, IconButton, Money, Row, T } from "@/ui/kit";
import { MonthButton } from "@/ui/month";
import { Loaded, StaleNote, useRefresh } from "@/ui/screen";
import { SearchBox, Sheet } from "@/ui/sheet";

const KINDS = [
  { key: "", label: "All" },
  { key: "withdrawal", label: "Out" },
  { key: "deposit", label: "In" },
  { key: "transfer", label: "Transfers" },
] as const;

export default function Activity() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const session = useSession();
  const params = useLocalSearchParams<{
    search?: string;
    sort?: string;
    month?: string;
    category?: string;
    budget?: string;
    tag?: string;
    accountId?: string;
    at?: string;
  }>();
  const [period, setPeriod] = useState<Period>(() =>
    resolvePeriod(undefined, today()),
  );
  const [filters, setFilters] = useState<FeedFilters>(NO_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [sorting, setSorting] = useState<readonly string[] | null>(null);
  const choices = useChoices();
  const unsorted = useToday().data?.unsorted.total ?? 0;
  const hidden = useHidden();
  const refresh = useRefresh();

  // Other screens open this tab with something already chosen.
  useEffect(() => {
    if (params.sort) setFilters({ ...NO_FILTERS, category: "none" });
  }, [params.sort]);
  useEffect(() => {
    if (!params.at) return;
    setFilters({
      ...NO_FILTERS,
      category: params.category ?? "",
      budget: params.budget ?? "",
      tag: params.tag ?? "",
      accountId: params.accountId ?? "",
    });
    setPeriod(resolvePeriod(params.month, today()));
    // Only a new visit counts, not every re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.at]);

  const slow = useDeferredValue(useSlow(filters, 350));
  const plain = JSON.stringify(slow) === JSON.stringify(NO_FILTERS);
  const read = useInfiniteQuery({
    queryKey: [session?.identity, "feed", period.key, slow],
    queryFn: ({ pageParam }) => loadFeed(api(), slow, period, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.pages ? last.page + 1 : undefined,
    enabled: Boolean(session),
    meta: { keep: plain && period.current },
  });
  const items = useMemo(
    () =>
      (read.data?.pages.flatMap((page) => page.items) ?? []).filter(
        (item) => !hidden.has(item.id),
      ),
    [read.data, hidden],
  );
  const days = useDays(items);
  const extra = [
    filters.accountId,
    filters.budget,
    filters.tag,
    filters.category === "none" ? "" : filters.category,
  ].filter(Boolean).length;
  const change = (patch: Partial<FeedFilters>) => {
    setPicked([]);
    setFilters((now) => ({ ...now, ...patch }));
  };
  const toggle = (id: string) =>
    setPicked((now) =>
      now.includes(id) ? now.filter((other) => other !== id) : [...now, id],
    );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <View style={{ paddingHorizontal: 18, paddingTop: 6, gap: 12 }}>
        {picked.length > 0 ? (
          <Row style={{ minHeight: 48, gap: 8 }}>
            <IconButton
              icon="close"
              label="Stop selecting"
              onPress={() => setPicked([])}
            />
            <T size={20} weight="700" style={{ flex: 1 }}>
              {picked.length} selected
            </T>
            <IconButton
              icon="tag"
              label="Choose a category"
              onPress={() => setSorting(picked)}
            />
            <IconButton
              icon="trash"
              label="Delete"
              color={c.bad}
              onPress={() => {
                removeTransactions(picked, "");
                setPicked([]);
              }}
            />
          </Row>
        ) : (
          <Head title="Activity">
            <MonthButton period={period} onChange={setPeriod} everything />
          </Head>
        )}
        <SearchBox
          key={params.search ?? "search"}
          value={filters.q}
          onChange={(q) => change({ q })}
          placeholder="Payee, note or amount"
          autoFocus={Boolean(params.search)}
        />
      </View>
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            gap: 8,
            paddingHorizontal: 18,
            paddingVertical: 12,
          }}
        >
          <Chip
            label={extra > 0 ? `Filters · ${extra}` : "Filters"}
            on={extra > 0}
            onPress={() => setFiltering(true)}
          />
          {KINDS.map((kind) => (
            <Chip
              key={kind.key}
              label={kind.label}
              on={filters.type === kind.key && filters.category !== "none"}
              onPress={() =>
                change({
                  type: kind.key,
                  ...(filters.category === "none" ? { category: "" } : {}),
                })
              }
            />
          ))}
          <Chip
            label={
              unsorted > 0 && period.current
                ? `To sort · ${unsorted}`
                : "To sort"
            }
            on={filters.category === "none"}
            onPress={() =>
              change({
                type: "",
                category: filters.category === "none" ? "" : "none",
              })
            }
          />
        </ScrollView>
      </View>
      <FlatList
        data={days}
        keyExtractor={(day) => day.date}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl {...refresh} />}
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingBottom: 28,
          gap: 14,
          width: "100%",
          maxWidth: 640,
          alignSelf: "center",
        }}
        onEndReachedThreshold={0.6}
        onEndReached={() => {
          if (read.hasNextPage && !read.isFetching) void read.fetchNextPage();
        }}
        ListHeaderComponent={
          read.data && read.error ? <StaleNote reads={[read]} /> : undefined
        }
        ListEmptyComponent={
          <Loaded read={read}>
            {() =>
              filters.category === "none" ? (
                <Empty
                  icon="check"
                  title="All sorted"
                  text="Every payment here has a category."
                />
              ) : (
                <Empty
                  icon="search"
                  title="Nothing found"
                  text={
                    plain
                      ? `There are no transactions in ${period.label}.`
                      : "Try fewer words, another month or all time."
                  }
                >
                  {period.kind === "all" ? null : (
                    <Button
                      label="Look in all time"
                      onPress={() => setPeriod(resolvePeriod("all", today()))}
                    />
                  )}
                </Empty>
              )
            }
          </Loaded>
        }
        ListFooterComponent={
          read.isFetchingNextPage ? (
            <ActivityIndicator color={c.accent} style={{ padding: 16 }} />
          ) : undefined
        }
        renderItem={({ item: day }) => (
          <Day
            day={day}
            picked={picked}
            onToggle={toggle}
            onCategory={(id) => setSorting([id])}
          />
        )}
      />
      <CategoryPicker
        ids={sorting}
        onClose={() => setSorting(null)}
        onDone={() => setPicked([])}
      />
      <Sheet
        open={filtering}
        onClose={() => setFiltering(false)}
        title="Filters"
      >
        {(
          [
            ["accountId", "Account", choices.data?.accounts.map(named)],
            ["category", "Category", choices.data?.categories.map(same)],
            [
              "budget",
              "Budget",
              choices.data?.budgets.map((item) => same(item.name)),
            ],
            ["tag", "Tag", choices.data?.tags.map(same)],
          ] as const
        ).map(([key, label, options]) => (
          <Select
            key={key}
            label={label}
            value={filters[key] === "none" ? "" : filters[key]}
            options={[{ value: "", label: "Any" }, ...(options ?? [])]}
            onChange={(value) => change({ [key]: value })}
          />
        ))}
        <Button
          kind="primary"
          label="Show"
          onPress={() => setFiltering(false)}
        />
        {extra > 0 ? (
          <Button
            label="Clear filters"
            onPress={() => {
              change({ ...NO_FILTERS, q: filters.q, type: filters.type });
              setFiltering(false);
            }}
          />
        ) : null}
      </Sheet>
    </View>
  );
}

const same = (name: string) => ({ value: name, label: name });
const named = ({ id, name }: { id: string; name: string }) => ({
  value: id,
  label: name,
});

/** Waits until typing pauses, so not every letter is a request. */
function useSlow<T>(value: T, ms: number): T {
  const [slow, setSlow] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return slow;
}

function Day({
  day,
  picked,
  onToggle,
  onCategory,
}: {
  day: FeedDay;
  picked: readonly string[];
  onToggle: (id: string) => void;
  onCategory: (id: string) => void;
}) {
  const c = useColors();
  const selecting = picked.length > 0;
  return (
    <View style={{ gap: 6 }}>
      <Row>
        <T
          accessibilityRole="header"
          size={15}
          weight="700"
          style={{ flex: 1 }}
        >
          {friendlyDay(day.date, today())}
        </T>
        {day.sum ? (
          <Money size={14} muted plus {...day.sum} code={day.sum.code} />
        ) : null}
      </Row>
      <View
        style={{
          backgroundColor: c.card,
          borderRadius: 20,
          paddingVertical: 4,
          overflow: "hidden",
        }}
      >
        {day.items.map((item) => (
          <SwipeRow
            key={item.id}
            item={item}
            enabled={!selecting}
            onCategory={() => onCategory(item.id)}
          >
            <View style={{ paddingHorizontal: 14, backgroundColor: c.card }}>
              <FeedRow
                item={item}
                selected={selecting ? picked.includes(item.id) : undefined}
                onPress={
                  selecting
                    ? () => onToggle(item.id)
                    : () => router.push(`/transaction/${item.id}`)
                }
                onLongPress={() => onToggle(item.id)}
              />
            </View>
          </SwipeRow>
        ))}
      </View>
    </View>
  );
}

function SwipeRow({
  item,
  enabled,
  onCategory,
  children,
}: {
  item: FeedItem;
  enabled: boolean;
  onCategory: () => void;
  children: React.ReactNode;
}) {
  const c = useColors();
  const methods = useRef<SwipeableMethods>(null);
  const sortable = item.type === "withdrawal" || item.type === "deposit";
  const side = (
    icon: "tag" | "trash",
    label: string,
    back: string,
    ink: string,
  ) => (
    <View
      // Choosing a row by holding it offers the same two actions.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 116,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        backgroundColor: back,
      }}
    >
      <Icon name={icon} size={20} color={ink} />
      <T size={15} weight="700" color={ink}>
        {label}
      </T>
    </View>
  );
  return (
    <Swipeable
      ref={methods}
      enabled={enabled}
      friction={1.6}
      overshootLeft={false}
      overshootRight={false}
      leftThreshold={70}
      rightThreshold={70}
      renderLeftActions={
        sortable ? () => side("tag", "Category", c.accent, c.on) : undefined
      }
      renderRightActions={() => side("trash", "Delete", c.bad, c.bg)}
      onSwipeableOpen={(direction) => {
        // The direction names the way the finger went.
        if (direction === "right") {
          methods.current?.close();
          onCategory();
        } else removeTransactions([item.id], item.party || item.title);
      }}
    >
      {children}
    </Swipeable>
  );
}
