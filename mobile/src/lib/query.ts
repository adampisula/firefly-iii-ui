import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import {
  focusManager,
  QueryClient,
  useQuery,
  type Query,
} from "@tanstack/react-query";
import { File, Paths } from "expo-file-system";
import { useState } from "react";
import { AppState } from "react-native";
import { FormProblem } from "../../../src/lib/forms.ts";
import { toast } from "../ui/toast";
import { ApiClientError, explain, isOffline, type ApiClient } from "./api";
import { api } from "./client";
import { useSession } from "./session";

export const KEEP_MS = 30 * 86_400_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Reading may be tried again; changes never are.
      retry: (count, error) =>
        count < 1 && error instanceof ApiClientError && error.retryable,
      staleTime: 30_000,
      gcTime: KEEP_MS,
      networkMode: "always",
    },
  },
});

// Coming back to the app reads again what is older than half a minute.
AppState.addEventListener("change", (state) =>
  focusManager.setFocused(state === "active"),
);

const file = () => new File(Paths.document, "figures.json");
/** The last figures, for when there is no connection. Left out of backups. */
export const persister = createAsyncStoragePersister({
  storage: {
    getItem: async () => (file().exists ? file().text() : null),
    setItem: async (_key, value) => file().write(value),
    removeItem: async () => {
      if (file().exists) file().delete();
    },
  },
  throttleTime: 2000,
  // A failed refresh leaves the last good figures in place. They are stored
  // as such, or one start without a connection would lose them.
  serialize: (client) =>
    JSON.stringify({
      ...client,
      clientState: {
        ...client.clientState,
        queries: client.clientState.queries.map((query) => ({
          ...query,
          state: {
            ...query.state,
            status: "success",
            error: null,
            fetchFailureCount: 0,
            fetchFailureReason: null,
          },
        })),
      },
    }),
});

export const worthKeeping = (query: Query) =>
  query.state.data !== undefined && query.meta?.keep === true;

/**
 * Reads something from Firefly and keeps it. `keep` also stores it on the
 * phone, so it can be read without a connection.
 */
export function useRead<T>(
  key: readonly unknown[],
  read: (client: ApiClient) => Promise<T>,
  options: { keep?: boolean; enabled?: boolean } = {},
) {
  const session = useSession();
  return useQuery({
    queryKey: [session?.identity, ...key],
    queryFn: () => read(api()),
    enabled: Boolean(session) && options.enabled !== false,
    meta: { keep: options.keep ?? false },
  });
}

export interface ChangeResult {
  ok: boolean;
  errors: Record<string, string>;
  error?: unknown;
}

/** The one path for changes: send once, say what happened, refresh. */
export function useChange() {
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const run = async (
    work: (client: ApiClient) => Promise<unknown>,
    done?: string | { text: string; label: string; undo: () => void },
  ): Promise<ChangeResult> => {
    if (busy) return { ok: false, errors: {} };
    setBusy(true);
    setErrors({});
    try {
      await work(api());
      if (typeof done === "string") toast(done);
      else if (done)
        toast(done.text, { action: { label: done.label, run: done.undo } });
      return { ok: true, errors: {} };
    } catch (error) {
      const fields =
        error instanceof FormProblem
          ? error.errors
          : error instanceof ApiClientError
            ? { ...error.fieldMessages }
            : {};
      setErrors(fields);
      toast(
        error instanceof FormProblem
          ? error.message
          : isOffline(error)
            ? `${explain(error)} Check whether it was saved before trying again.`
            : explain(error),
        { bad: true },
      );
      return { ok: false, errors: fields, error };
    } finally {
      setBusy(false);
      void queryClient.invalidateQueries();
    }
  };
  return { busy, errors, setErrors, run };
}
