import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import { createStore } from "./store";

/** One connected Firefly. Kept in Keychain or Keystore, nowhere else. */
export interface Session {
  origin: string;
  email: string;
  /** Changes with every connection, so cached figures never mix. */
  identity: string;
  auth:
    | { kind: "token"; token: string }
    | {
        kind: "oauth";
        clientId: string;
        access: string;
        refresh: string;
        expiresAt: number;
      };
}

const KEY = "firefly.session";
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};
// A token is longer than the 2 kB some versions of secure storage accept.
const CHUNK = 1800;
const store = createStore<Session | null>(null);

export async function loadSession(): Promise<void> {
  try {
    const count = Number(await SecureStore.getItemAsync(KEY, OPTIONS));
    if (!count) return;
    const parts = await Promise.all(
      Array.from({ length: count }, (_, index) =>
        SecureStore.getItemAsync(`${KEY}.${index}`, OPTIONS),
      ),
    );
    store.set(JSON.parse(parts.join("")) as Session);
  } catch {
    // Unreadable, for example after restoring a phone: connect again.
  }
}

export async function saveSession(session: Session): Promise<void> {
  const raw = JSON.stringify(session);
  const parts = raw.match(new RegExp(`.{1,${CHUNK}}`, "gs")) ?? [];
  await Promise.all(
    parts.map((part, index) =>
      SecureStore.setItemAsync(`${KEY}.${index}`, part, OPTIONS),
    ),
  );
  await SecureStore.setItemAsync(KEY, String(parts.length), OPTIONS);
  store.set(session);
}

export async function clearSession(): Promise<void> {
  const count = Number(await SecureStore.getItemAsync(KEY, OPTIONS));
  await SecureStore.deleteItemAsync(KEY, OPTIONS);
  for (let index = 0; index < (count || 0); index += 1)
    await SecureStore.deleteItemAsync(`${KEY}.${index}`, OPTIONS);
  store.set(null);
}

export const getSession = store.get;
export function useSession(): Session | null {
  return useSyncExternalStore(store.subscribe, store.get);
}
