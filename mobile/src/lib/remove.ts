import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { toast } from "../ui/toast";
import { explain } from "./api";
import { api } from "./client";
import { queryClient } from "./query";
import { createStore } from "./store";

/**
 * Firefly cannot bring a transaction back. So it is hidden first, and only
 * deleted once the time to undo has passed or the app is left.
 */
const hidden = createStore<ReadonlySet<string>>(new Set());
const waiting = new Map<string, () => void>();
const UNDO_MS = 8000;

const show = (ids: readonly string[]) =>
  hidden.set((now) => new Set([...now].filter((id) => !ids.includes(id))));

async function send(ids: readonly string[]) {
  let done = 0;
  try {
    for (const id of ids) {
      await api().request("transactions.delete", {
        pathParameters: { transactionGroup: id },
      });
      done += 1;
    }
  } catch (error) {
    toast(
      ids.length === 1
        ? `Not deleted. ${explain(error)}`
        : `Deleted ${done} of ${ids.length}. ${explain(error)}`,
      { bad: true },
    );
    show(ids.slice(done));
  }
  await queryClient.invalidateQueries();
}

export function removeTransactions(ids: readonly string[], name: string) {
  hidden.set((now) => new Set([...now, ...ids]));
  const key = ids.join();
  const finish = () => {
    clearTimeout(timer);
    if (waiting.delete(key)) void send(ids);
  };
  const timer = setTimeout(finish, UNDO_MS);
  waiting.set(key, finish);
  toast(
    ids.length > 1
      ? `${ids.length} deleted`
      : name
        ? `${name} deleted`
        : "Deleted",
    {
      action: {
        label: "Undo",
        run: () => {
          if (!waiting.delete(key)) return;
          clearTimeout(timer);
          show(ids);
        },
      },
    },
  );
}

AppState.addEventListener("change", (state) => {
  if (state === "background")
    for (const finish of [...waiting.values()]) finish();
});

export const useHidden = () =>
  useSyncExternalStore(hidden.subscribe, hidden.get);
