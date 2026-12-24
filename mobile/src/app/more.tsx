import { router } from "expo-router";
import * as LocalAuthentication from "expo-local-authentication";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Platform } from "react-native";
import { SUPPORTED_BACKEND_VERSION, explain } from "@/lib/api";
import { disconnect } from "@/lib/leave";
import {
  allowReminders,
  refreshReminders,
  stopReminders,
} from "@/lib/reminders";
import { readAddress } from "@/lib/server";
import { useSession } from "@/lib/session";
import { changeSettings, useSettings, type Settings } from "@/lib/settings";
import { askOwner } from "@/screens/lock";
import { useColors } from "@/theme";
import { Field, Toggle } from "@/ui/fields";
import { Icon, type IconName } from "@/ui/icon";
import { Button, Card, Fact, Item, Section, SubHead, T } from "@/ui/kit";
import { Screen } from "@/ui/screen";
import { Confirm, Picker, Sheet } from "@/ui/sheet";
import { toast } from "@/ui/toast";

const LOOKS: readonly { value: Settings["appearance"]; label: string }[] = [
  { value: "system", label: "Follows the phone" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];
const AFTER = [
  { value: "0", label: "At once" },
  { value: "60", label: "After 1 minute" },
  { value: "300", label: "After 5 minutes" },
  { value: "900", label: "After 15 minutes" },
];
const REMIND = [
  { value: "", label: "Off" },
  { value: "0", label: "On the day" },
  { value: "1", label: "The day before" },
  { value: "2", label: "Two days before" },
  { value: "7", label: "A week before" },
];
const labelOf = (
  options: readonly { value: string; label: string }[],
  value: string,
) => options.find((option) => option.value === value)?.label ?? "";

export default function More() {
  const c = useColors();
  const session = useSession();
  const settings = useSettings();
  const [open, setOpen] = useState<
    "" | "look" | "after" | "remind" | "web" | "server" | "leave"
  >("");
  const [web, setWeb] = useState(settings.webUrl);
  const [webError, setWebError] = useState("");
  const [leaving, setLeaving] = useState(false);
  const arrow = <Icon name="right" size={18} color={c.muted} />;
  const line = (
    icon: IconName,
    title: string,
    note: string | undefined,
    onPress: () => void,
  ) => (
    <Item
      key={title}
      icon={icon}
      tone={c.accent}
      title={title}
      note={note}
      onPress={onPress}
      end={arrow}
    />
  );

  const setLock = async (on: boolean) => {
    if (on) {
      const level = await LocalAuthentication.getEnrolledLevelAsync();
      if (level === LocalAuthentication.SecurityLevel.NONE)
        return toast("Set a screen lock on this phone first.", { bad: true });
    }
    if (await askOwner()) changeSettings({ lock: on });
  };
  const setRemind = async (value: string) => {
    if (value === "") {
      changeSettings({ remindDays: null });
      await stopReminders();
      return;
    }
    if (!(await allowReminders()))
      return toast("Allow notifications in the phone's settings first.", {
        bad: true,
      });
    changeSettings({ remindDays: Number(value) });
    try {
      const count = await refreshReminders();
      toast(
        count === 0
          ? "On. No bills are coming up."
          : `On, with ${count} coming up.`,
      );
    } catch (error) {
      toast(`On from the next start. ${explain(error)}`, { bad: true });
    }
  };
  const openWeb = () => {
    if (settings.webUrl) void WebBrowser.openBrowserAsync(settings.webUrl);
    else setOpen("web");
  };

  return (
    <Screen>
      <SubHead title="Settings and tools" />
      <Section title="Tools" />
      <Card style={{ paddingVertical: 6 }}>
        {line("chart", "Insights", "Where your money goes", () =>
          router.push("/insights"),
        )}
        {line("rule", "Rules", "Sort transactions for you", () =>
          router.push("/rules"),
        )}
        {line("repeat", "Recurring", "Transactions that make themselves", () =>
          router.push("/recurring"),
        )}
        {line("tag", "Categories and tags", undefined, () =>
          router.push("/sorting"),
        )}
        {line("clip", "Receipts and files", undefined, () =>
          router.push("/files"),
        )}
      </Card>
      <Section title="This phone" />
      <Card style={{ paddingVertical: 6 }}>
        <Toggle
          label="Lock with face, finger or phone code"
          value={settings.lock}
          onChange={(on) => void setLock(on)}
        />
        {settings.lock
          ? line(
              "lock",
              "Lock again",
              labelOf(AFTER, String(settings.lockAfter)),
              () => setOpen("after"),
            )
          : null}
        <Toggle
          label="Hide amounts"
          note="Or tap the total under Today."
          value={settings.hideAmounts}
          onChange={(hideAmounts) => changeSettings({ hideAmounts })}
        />
        {Platform.OS === "android" ? (
          <Toggle
            label="Allow screenshots"
            note="Also shows the app in the list of recent apps."
            value={settings.allowScreenshots}
            onChange={(allowScreenshots) =>
              changeSettings({ allowScreenshots })
            }
          />
        ) : null}
        {line(
          "cal",
          "Bill reminders",
          labelOf(REMIND, String(settings.remindDays ?? "")),
          () => setOpen("remind"),
        )}
        {line("sun", "Appearance", labelOf(LOOKS, settings.appearance), () =>
          setOpen("look"),
        )}
      </Card>
      <Section title="Your Firefly" />
      <Card style={{ paddingVertical: 6 }}>
        {line(
          "shield",
          "Connection",
          session?.origin.replace(/^https?:\/\//, ""),
          () => setOpen("server"),
        )}
        {line(
          "gear",
          "Currencies, export and the rest",
          "Opens the web app",
          openWeb,
        )}
      </Card>

      <Picker
        open={open === "look"}
        onClose={() => setOpen("")}
        title="Appearance"
        options={LOOKS}
        value={settings.appearance}
        onPick={(value) =>
          changeSettings({ appearance: value as Settings["appearance"] })
        }
      />
      <Picker
        open={open === "after"}
        onClose={() => setOpen("")}
        title="Lock again"
        options={AFTER}
        value={String(settings.lockAfter)}
        onPick={(value) => changeSettings({ lockAfter: Number(value) })}
      />
      <Picker
        open={open === "remind"}
        onClose={() => setOpen("")}
        title="Bill reminders"
        options={REMIND}
        value={String(settings.remindDays ?? "")}
        onPick={(value) => void setRemind(value)}
      />
      <Sheet
        open={open === "web"}
        onClose={() => setOpen("")}
        title="Where is your web app?"
      >
        <Field
          label="Address of the web app"
          value={web}
          onChange={setWeb}
          error={webError}
          placeholder="https://money.example.com"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Button
          kind="primary"
          label="Save and open"
          onPress={() => {
            const address = readAddress(web);
            if (!address.ok) return setWebError(address.message);
            setWebError("");
            changeSettings({ webUrl: address.origin });
            setOpen("");
            void WebBrowser.openBrowserAsync(address.origin);
          }}
        />
      </Sheet>
      <Sheet
        open={open === "server"}
        onClose={() => setOpen("")}
        title="Connection"
      >
        <Card style={{ paddingVertical: 4 }}>
          <Fact first label="Address">
            {session?.origin ?? ""}
          </Fact>
          <Fact label="Account">{session?.email ?? ""}</Fact>
          <Fact label="Signed in with">
            {session?.auth.kind === "oauth" ? "Browser" : "Access token"}
          </Fact>
          <Fact label="Made for">
            {`Firefly III ${SUPPORTED_BACKEND_VERSION}`}
          </Fact>
        </Card>
        {session?.origin.startsWith("http://") ? (
          <T size={15} color={c.warn}>
            This connection is not encrypted.
          </T>
        ) : null}
        <Button
          label="Change the web app address"
          onPress={() => setOpen("web")}
        />
        <Button
          kind="danger"
          label="Disconnect this phone"
          onPress={() => setOpen("leave")}
        />
      </Sheet>
      <Confirm
        open={open === "leave"}
        onClose={() => setOpen("")}
        title="Disconnect this phone?"
        text="Your sign-in, saved figures and payments still waiting here are removed from this phone. Nothing in Firefly changes. An access token keeps working until you delete it in Firefly."
        label="Disconnect"
        busy={leaving}
        onConfirm={() => {
          setLeaving(true);
          void disconnect();
        }}
      />
    </Screen>
  );
}
