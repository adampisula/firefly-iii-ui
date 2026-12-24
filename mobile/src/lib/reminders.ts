import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { billsInPeriod } from "../../../src/features/subscriptions/month.ts";
import { listBills } from "../../../src/features/subscriptions/service.ts";
import { addDays } from "../../../src/lib/period.ts";
import { api } from "./client";
import { planReminders } from "./plan";
import { getSettings } from "./settings";
import { today } from "./today";

const CHANNEL = "bills";

export async function allowReminders(): Promise<boolean> {
  if (Platform.OS === "android")
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: "Bills",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  const now = await Notifications.getPermissionsAsync();
  if (now.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export const stopReminders = () =>
  Notifications.cancelAllScheduledNotificationsAsync();

/** Makes the coming reminders again from the bills in Firefly. */
export async function refreshReminders(): Promise<number> {
  const { remindDays } = getSettings();
  if (remindDays === null) return 0;
  const day = today();
  const range = {
    key: "coming",
    kind: "rolling" as const,
    start: day,
    end: addDays(day, 62),
    label: "",
    current: true,
  };
  const bills = await listBills(api(), false, range);
  const plan = planReminders(
    billsInPeriod(bills, range, day),
    day,
    new Date().getHours(),
    remindDays,
  );
  await stopReminders();
  for (const item of plan)
    await Notifications.scheduleNotificationAsync({
      identifier: item.id,
      content: { title: item.title, body: item.body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(`${item.date}T09:00:00`),
        channelId: CHANNEL,
      },
    });
  return plan.length;
}
