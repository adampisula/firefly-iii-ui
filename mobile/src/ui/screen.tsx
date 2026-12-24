import { useState, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  RefreshControl,
  ScrollView,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { explain, isOffline } from "../lib/api";
import { queryClient } from "../lib/query";
import { useColors } from "../theme";
import { Icon } from "./icon";
import { Button, Card, Press, Row, T } from "./kit";

interface Read {
  data: unknown;
  error: unknown;
  dataUpdatedAt: number;
}

export function Screen({
  children,
  reads = [],
  footer,
  header,
}: {
  children: ReactNode;
  /** What this screen shows, to say when it is old. */
  reads?: readonly Read[];
  /** Stays in place below the content. */
  footer?: ReactNode;
  header?: ReactNode;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const refresh = useRefresh();
  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}
    >
      {header ? (
        <View style={{ paddingHorizontal: 18, paddingTop: 6 }}>{header}</View>
      ) : null}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        refreshControl={
          reads.length > 0 ? <RefreshControl {...refresh} /> : undefined
        }
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 6,
          paddingBottom: 28 + (footer ? 0 : insets.bottom),
          gap: 12,
          width: "100%",
          maxWidth: 640,
          alignSelf: "center",
        }}
      >
        {children}
      </ScrollView>
      {footer ? (
        <View
          style={{
            paddingHorizontal: 18,
            paddingTop: 10,
            paddingBottom: insets.bottom + 12,
            gap: 8,
            backgroundColor: c.bg,
          }}
        >
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

export function useRefresh() {
  const c = useColors();
  const [refreshing, setRefreshing] = useState(false);
  return {
    refreshing,
    tintColor: c.accent,
    colors: [c.accent],
    progressBackgroundColor: c.card,
    onRefresh: () => {
      setRefreshing(true);
      void queryClient
        .refetchQueries({ type: "active" })
        .finally(() => setRefreshing(false));
    },
  };
}

function when(at: number): string {
  const date = new Date(at);
  const time = date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  return date.toDateString() === new Date().toDateString()
    ? `${time} today`
    : `${date.toLocaleDateString([], { day: "numeric", month: "short" })}, ${time}`;
}

/** Says when figures are old, without taking them away. */
export function StaleNote({ reads }: { reads: readonly Read[] }) {
  const c = useColors();
  const failed = reads.find((read) => read.error && read.data !== undefined);
  if (!failed) return null;
  const oldest = Math.min(
    ...reads.filter((read) => read.error).map((read) => read.dataUpdatedAt),
  );
  return (
    <Card style={{ paddingVertical: 10 }}>
      <Row accessibilityLiveRegion="polite">
        <Icon name="offline" color={c.warn} />
        <View style={{ flex: 1 }}>
          <T weight="700">
            {isOffline(failed.error)
              ? "No connection to your Firefly"
              : "Could not update"}
          </T>
          <T size={14} muted>
            Figures are from {when(oldest)}.
          </T>
        </View>
        <Press
          onPress={() => void queryClient.refetchQueries({ type: "active" })}
          style={{
            minHeight: 44,
            justifyContent: "center",
            paddingHorizontal: 6,
          }}
        >
          <T weight="700" color={c.accent}>
            Retry
          </T>
        </Press>
      </Row>
    </Card>
  );
}

/** Loading, failed, or the content. */
export function Loaded<T>({
  read,
  children,
}: {
  read: { data: T | undefined; error: unknown; refetch: () => unknown };
  children: (data: T) => ReactNode;
}) {
  const c = useColors();
  if (read.data !== undefined) return <>{children(read.data)}</>;
  if (read.error)
    return (
      <Card style={{ gap: 12, alignItems: "center", paddingVertical: 24 }}>
        <Icon name="offline" size={28} color={c.warn} />
        <T weight="600" style={{ textAlign: "center" }}>
          {explain(read.error)}
        </T>
        <Button
          label="Try again"
          onPress={() => void read.refetch()}
          style={{ alignSelf: "stretch" }}
        />
      </Card>
    );
  return (
    <View accessible accessibilityLabel="Loading" style={{ gap: 12 }}>
      {[132, 76, 220].map((height) => (
        <View
          key={height}
          style={{ height, borderRadius: 20, backgroundColor: c.card }}
        />
      ))}
    </View>
  );
}
