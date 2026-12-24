/**
 * The phone's Firefly client. It takes the same calls as the web app's
 * server-side one, so everything in ../src/features works with both.
 */
import {
  ApiClientError,
  errorForStatus,
  fieldMessagesFromResponse,
} from "../../../src/lib/api/errors.ts";
import {
  MAX_COMPATIBILITY_AGE_MS,
  SUPPORTED_BACKEND_VERSION,
} from "../../../src/lib/api/compatibility.ts";
import {
  API_OPERATIONS,
  resolveOperationPath,
  type ApiOperation,
} from "../../../src/lib/api/operations.ts";
import type {
  ApiQuery,
  ApiResponse,
  createApiClient,
} from "../../../src/lib/api/client.ts";

export type ApiClient = ReturnType<typeof createApiClient>;
export { ApiClientError, SUPPORTED_BACKEND_VERSION };

const TIMEOUT_MS = 15_000;

export async function send(
  url: string,
  init: RequestInit & { retryable?: boolean },
  signal?: AbortSignal,
): Promise<Response> {
  const abort = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    abort.abort();
  }, TIMEOUT_MS);
  const cancel = () => abort.abort();
  signal?.addEventListener("abort", cancel);
  try {
    return await fetch(url, { ...init, signal: abort.signal });
  } catch {
    if (signal?.aborted)
      throw new ApiClientError("The request was cancelled.", "request_aborted");
    throw new ApiClientError(
      timedOut
        ? "Your Firefly took too long to answer."
        : "Your Firefly could not be reached.",
      timedOut ? "upstream_timeout" : "upstream_unavailable",
      undefined,
      init.retryable,
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}

function search(query: ApiQuery | undefined): string {
  if (!query) return "";
  const entries =
    query instanceof URLSearchParams
      ? [...query.entries()]
      : Object.entries(query).filter(
          ([, value]) => value !== undefined && value !== null,
        );
  const text = entries
    .map(
      ([key, value]) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`,
    )
    .join("&");
  return text ? `?${text}` : "";
}

export class WrongVersionError extends Error {}

export interface PhoneClientOptions {
  origin: string;
  getToken(): Promise<string>;
  /** Firefly no longer accepts the sign-in. */
  onRejected?(): void;
}

export function createPhoneClient(options: PhoneClientOptions): ApiClient {
  const base = `${options.origin}/api/v1`;
  let checkedAt = 0;
  let checking: Promise<void> | null = null;

  const call = async (
    path: string,
    init: RequestInit & { retryable?: boolean },
    signal?: AbortSignal,
  ) => {
    const response = await send(
      `${base}/${path}`,
      {
        ...init,
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${await options.getToken()}`,
          ...(init.headers as Record<string, string>),
        },
      },
      signal,
    );
    if (response.status === 401) options.onRejected?.();
    if (!response.ok)
      throw errorForStatus(
        response.status,
        Boolean(init.retryable),
        await fieldMessagesFromResponse(response),
      );
    return response;
  };

  /** Figures and changes are only for the version this app was tested with. */
  const checkVersion = () => {
    if (Date.now() - checkedAt <= MAX_COMPATIBILITY_AGE_MS)
      return Promise.resolve();
    checking ??= (async () => {
      try {
        const response = await call("about", {
          method: "GET",
          retryable: true,
        });
        const about = (await response.json().catch(() => null)) as {
          data?: { version?: unknown };
        } | null;
        const version = about?.data?.version;
        if (version !== SUPPORTED_BACKEND_VERSION)
          throw new WrongVersionError(
            typeof version === "string"
              ? `Your server runs Firefly III ${version}. This app needs ${SUPPORTED_BACKEND_VERSION}.`
              : "This address did not answer like Firefly III.",
          );
        checkedAt = Date.now();
      } finally {
        checking = null;
      }
    })();
    return checking;
  };

  return {
    async request<T = unknown>(
      operation: ApiOperation,
      request: Parameters<ApiClient["request"]>[1] = {},
    ): Promise<ApiResponse<T>> {
      const definition = API_OPERATIONS[operation];
      if (definition.financial) await checkVersion();
      const path = resolveOperationPath(operation, request.pathParameters);
      const init: RequestInit & { retryable?: boolean } = {
        method: definition.method,
        retryable: definition.method === "GET",
      };
      if (request.body instanceof Uint8Array) {
        init.body = request.body as unknown as BodyInit;
        init.headers = { "Content-Type": "application/octet-stream" };
      } else if (definition.method === "POST" || definition.method === "PUT") {
        // Firefly refuses these without a JSON body, even an empty one.
        init.body = JSON.stringify(request.body ?? {});
        init.headers = { "Content-Type": "application/json" };
      }
      const response = await call(
        path + search(request.query),
        init,
        request.signal,
      );
      let data: unknown = null;
      if (request.responseType === "binary")
        data = new Uint8Array(await response.arrayBuffer());
      else if (response.status !== 204) {
        const text = await response.text();
        try {
          data = text ? JSON.parse(text) : null;
        } catch {
          data = text;
        }
      }
      return {
        status: response.status,
        headers: response.headers,
        data: data as T,
      };
    },
  };
}

/** True when the phone could not get through, as opposed to being refused. */
export function isOffline(error: unknown): boolean {
  return (
    error instanceof ApiClientError &&
    ["upstream_unavailable", "upstream_timeout"].includes(error.code)
  );
}

export function explain(error: unknown): string {
  if (error instanceof ApiClientError && error.status === 401)
    return "Your Firefly does not accept this sign-in any more.";
  if (error instanceof ApiClientError)
    return Object.values(error.fieldMessages)[0] ?? error.message;
  if (error instanceof WrongVersionError) return error.message;
  return "Something went wrong and nothing was confirmed. Check before trying again.";
}
