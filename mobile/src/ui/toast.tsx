import { useEffect, useSyncExternalStore } from "react";
import { AccessibilityInfo, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createStore } from "../lib/store";
import { useColors } from "../theme";
import { Press, T } from "./kit";

interface Toast {
  id: number;
  text: string;
  bad?: boolean;
  action?: { label: string; run: () => void };
}
const store = createStore<Toast | null>(null);

export function toast(text: string, options: Omit<Toast, "id" | "text"> = {}) {
  store.set({ id: Date.now(), text, ...options });
  AccessibilityInfo.announceForAccessibility(text);
}

export function ToastHost({ lifted = 84 }: { lifted?: number }) {
  const now = useSyncExternalStore(store.subscribe, store.get);
  const c = useColors();
  const insets = useSafeAreaInsets();
  // Not `entering` and `exiting`: after one message has left that way, Android
  // hides the next one, and its Undo, from screen readers.
  const shown = useSharedValue(0);
  const rise = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: (1 - shown.value) * 16 }],
  }));
  useEffect(() => {
    if (!now) return;
    shown.value = 0;
    shown.value = withTiming(1, { duration: 180 });
    const timer = setTimeout(
      () => store.set((latest) => (latest?.id === now.id ? null : latest)),
      now.action || now.bad ? 8000 : Math.max(3500, now.text.length * 100),
    );
    return () => clearTimeout(timer);
  }, [now, shown]);
  return (
    <Animated.View
      collapsable={false}
      pointerEvents="box-none"
      style={[
        {
          position: "absolute",
          left: 16,
          right: 16,
          bottom: insets.bottom + lifted,
          alignItems: "center",
        },
        rise,
      ]}
    >
      {now ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            maxWidth: 480,
            minHeight: 52,
            paddingLeft: 18,
            paddingRight: now.action ? 6 : 18,
            borderRadius: 17,
            backgroundColor: c.ink,
          }}
        >
          <T
            size={15}
            weight="600"
            color={c.bg}
            style={{ flexShrink: 1, paddingVertical: 10 }}
          >
            {now.text}
          </T>
          {now.action ? (
            <Press
              onPress={() => {
                store.set(null);
                now.action?.run();
              }}
              style={{
                minHeight: 44,
                paddingHorizontal: 14,
                justifyContent: "center",
              }}
            >
              <T
                size={15}
                weight="700"
                color={c.bg}
                style={{ textDecorationLine: "underline" }}
              >
                {now.action.label}
              </T>
            </Press>
          ) : null}
        </View>
      ) : null}
    </Animated.View>
  );
}
