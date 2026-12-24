import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import { useSyncExternalStore } from "react";
import { absolute } from "../../../src/lib/finance/decimal.ts";
import {
  entryTotal,
  type EntryDraft,
} from "../../../src/features/entry/draft.ts";
import { toFeed } from "../../../src/features/transactions/query.ts";
import { mapTransactionList } from "../../../src/features/transactions/service.ts";
import type { FeedItem } from "../../../src/features/transactions/feed.ts";
import type { ApiClient } from "./api";
import { getSession } from "./session";
import { createStore } from "./store";

/** A payment that waits on the phone. It is only sent when someone says so. */
export interface Waiting {
  id: string;
  identity: string;
  draft: EntryDraft;
  /** The amount with its currency, for the list. */
  code: string;
  places: number;
  savedAt: number;
}

const KEY = "waiting";
const store = createStore<Waiting[]>([]);

export async function loadOutbox(): Promise<void> {
  try {
    store.set(JSON.parse((await AsyncStorage.getItem(KEY)) ?? "[]"));
  } catch {
    // Nothing readable was waiting.
  }
}

const save = (next: Waiting[]) => {
  store.set(next);
  return AsyncStorage.setItem(KEY, JSON.stringify(next));
};

export async function keepForLater(
  draft: EntryDraft,
  code: string,
  places: number,
): Promise<void> {
  await save([
    ...store.get(),
    {
      id: randomUUID(),
      identity: getSession()?.identity ?? "",
      draft,
      code,
      places,
      savedAt: Date.now(),
    },
  ]);
}

export const discardWaiting = (id: string) =>
  save(store.get().filter((item) => item.id !== id));
export const clearOutbox = () => save([]);

export function useOutbox(): Waiting[] {
  return useSyncExternalStore(store.subscribe, store.get);
}

/** The same payment may have arrived after all: same day, amount and kind. */
export async function findSame(
  client: ApiClient,
  draft: EntryDraft,
): Promise<FeedItem[]> {
  const total = absolute(entryTotal(draft.rows));
  const response = await client.request("transactions.search", {
    query: {
      query: `date_on:${draft.date} amount_is:${total} type:${draft.type}`,
      limit: 10,
    },
  });
  return toFeed(mapTransactionList(response.data)).items;
}
