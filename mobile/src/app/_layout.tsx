import {
  Urbanist_400Regular,
  Urbanist_500Medium,
  Urbanist_600SemiBold,
  Urbanist_700Bold,
  useFonts,
} from "@expo-google-fonts/urbanist";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { Stack } from "expo-router";
import * as ScreenCapture from "expo-screen-capture";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Lock } from "@/screens/lock";
import { Rejected } from "@/screens/rejected";
import { ShareCatcher } from "@/screens/share-catcher";
import { loadOutbox } from "@/lib/outbox";
import { KEEP_MS, persister, queryClient, worthKeeping } from "@/lib/query";
import { refreshReminders } from "@/lib/reminders";
import { loadSession, useSession } from "@/lib/session";
import { loadSettings, useSettings } from "@/lib/settings";
import { useColors, useDark } from "@/theme";
import { ToastHost } from "@/ui/toast";

void SplashScreen.preventAutoHideAsync();

/** Whatever page a link opens, Today and the other tabs are behind it. */
export const unstable_settings = { anchor: "(tabs)" };

/** A route missing here would open without a sign-in; a test checks it. */
const SIGNED_IN = [
  "account/[id]",
  "account/edit",
  "bill/[id]",
  "bill/edit",
  "budget/[id]",
  "budget/edit",
  "check/[id]",
  "files",
  "goal/[id]",
  "goal/edit",
  "insights",
  "more",
  "recurring",
  "recurring/edit",
  "rule/edit",
  "rules",
  "sorting",
  "transaction/[id]",
];

export default function Layout() {
  const [fonts] = useFonts({
    Urbanist_400Regular,
    Urbanist_500Medium,
    Urbanist_600SemiBold,
    Urbanist_700Bold,
  });
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void Promise.all([loadSettings(), loadSession(), loadOutbox()]).finally(
      () => setReady(true),
    );
  }, []);
  if (!fonts || !ready) return null;
  return <App />;
}

function App() {
  const session = useSession();
  const { allowScreenshots } = useSettings();
  const c = useColors();
  const dark = useDark();

  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(c.bg);
  }, [c.bg]);
  // Also keeps amounts out of the list of recent apps.
  useEffect(() => {
    if (Platform.OS === "ios")
      void ScreenCapture.enableAppSwitcherProtectionAsync();
    else if (allowScreenshots || __DEV__)
      void ScreenCapture.allowScreenCaptureAsync();
    else void ScreenCapture.preventScreenCaptureAsync();
  }, [allowScreenshots]);
  useEffect(() => {
    if (session) refreshReminders().catch(() => undefined);
  }, [session]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.bg }}>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister,
          maxAge: KEEP_MS,
          // Raise this when stored figures change shape. Whose they are is in
          // the key of each query.
          buster: "1",
          dehydrateOptions: {
            shouldDehydrateQuery: worthKeeping,
          },
        }}
      >
        <StatusBar style={dark ? "light" : "dark"} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: c.bg },
          }}
        >
          <Stack.Protected guard={!session}>
            <Stack.Screen name="connect" options={{ animation: "fade" }} />
          </Stack.Protected>
          <Stack.Protected guard={Boolean(session)}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="add" options={{ presentation: "modal" }} />
            {SIGNED_IN.map((name) => (
              <Stack.Screen key={name} name={name} />
            ))}
          </Stack.Protected>
        </Stack>
        {session ? <ShareCatcher /> : null}
        <Rejected />
        <ToastHost />
        <Lock />
      </PersistQueryClientProvider>
    </GestureHandlerRootView>
  );
}
