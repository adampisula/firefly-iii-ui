import { router, Tabs } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/theme";
import { Icon, type IconName } from "@/ui/icon";
import { Press, T } from "@/ui/kit";

const TABS: Readonly<Record<string, { icon: IconName; label: string }>> = {
  index: { icon: "home", label: "Today" },
  activity: { icon: "list", label: "Activity" },
  plan: { icon: "plan", label: "Plan" },
  accounts: { icon: "wallet", label: "Accounts" },
};

type BarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>
>[0];

function TabBar({ state, emitter, navigateToTab }: BarProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const tab = (index: number) => {
    const route = state.routes[index];
    const { icon, label } = TABS[route.name];
    const on = state.index === index;
    return (
      <Press
        key={route.key}
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: on }}
        onPress={() => {
          const event = emitter.emit({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });
          if (!on && !event.defaultPrevented) navigateToTab(route.key);
        }}
        style={{
          flex: 1,
          minHeight: 50,
          alignItems: "center",
          justifyContent: "center",
          gap: 2,
        }}
      >
        <Icon name={icon} size={23} color={on ? c.accent : c.muted} />
        <T
          size={12}
          weight="600"
          color={on ? c.accent : c.muted}
          maxFontSizeMultiplier={1.2}
          numberOfLines={1}
        >
          {label}
        </T>
      </Press>
    );
  };
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        paddingTop: 8,
        paddingHorizontal: 12,
        paddingBottom: insets.bottom + 6,
        backgroundColor: c.bg,
        borderTopWidth: 1,
        borderColor: c.line,
      }}
    >
      {tab(0)}
      {tab(1)}
      <View style={{ flex: 1, alignItems: "center" }}>
        <Press
          onPress={() => router.push("/add")}
          accessibilityLabel="Add transaction"
          style={{
            width: 56,
            height: 50,
            borderRadius: 18,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: c.accent,
          }}
        >
          <Icon name="plus" size={26} color={c.on} />
        </Press>
      </View>
      {tab(2)}
      {tab(3)}
    </View>
  );
}

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="activity" />
      <Tabs.Screen name="plan" />
      <Tabs.Screen name="accounts" />
    </Tabs>
  );
}
