import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { createStore } from "./store";

export interface Settings {
  appearance: "system" | "light" | "dark";
  /** Ask for a face, finger or phone code before showing anything. */
  lock: boolean;
  /** Seconds in the background before the lock comes back. */
  lockAfter: number;
  hideAmounts: boolean;
  allowScreenshots: boolean;
  /** Days before a bill is due; null for no reminders. */
  remindDays: number | null;
  webUrl: string;
}

const DEFAULTS: Settings = {
  appearance: "system",
  lock: false,
  lockAfter: 60,
  hideAmounts: false,
  allowScreenshots: false,
  remindDays: null,
  webUrl: "",
};
const KEY = "settings";
const store = createStore(DEFAULTS);

export async function loadSettings(): Promise<void> {
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  if (!raw) return;
  try {
    store.set({ ...DEFAULTS, ...JSON.parse(raw) });
  } catch {
    // Unreadable settings fall back to the defaults.
  }
}

export function changeSettings(patch: Partial<Settings>): void {
  store.set((now) => ({ ...now, ...patch }));
  void AsyncStorage.setItem(KEY, JSON.stringify(store.get()));
}

export const resetSettings = () => changeSettings(DEFAULTS);
export const getSettings = store.get;
export function useSettings(): Settings {
  return useSyncExternalStore(store.subscribe, store.get);
}
