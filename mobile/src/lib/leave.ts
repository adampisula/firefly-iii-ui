import { clearOutbox } from "./outbox";
import { persister, queryClient } from "./query";
import { stopReminders } from "./reminders";
import { clearSession } from "./session";
import { resetSettings } from "./settings";

/** Takes everything of this Firefly off the phone. */
export async function disconnect(): Promise<void> {
  queryClient.clear();
  await Promise.allSettled([
    persister.removeClient(),
    clearOutbox(),
    stopReminders(),
  ]);
  resetSettings();
  await clearSession();
}
