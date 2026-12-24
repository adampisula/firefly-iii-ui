/** What went wrong with a Firefly request. Shared with the phone app. */
export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number | undefined;
  readonly retryable: boolean;
  readonly fieldPaths: readonly string[];
  /** Firefly's own validation text per field, for showing next to the field. */
  readonly fieldMessages: Readonly<Record<string, string>>;

  constructor(
    message: string,
    code: string,
    status?: number,
    retryable = false,
    fieldPaths: readonly string[] = [],
    fieldMessages: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
    this.retryable = retryable;
    this.fieldPaths = fieldPaths;
    this.fieldMessages = fieldMessages;
  }
}

export function errorForStatus(
  status: number,
  retryable: boolean,
  fieldMessages: Readonly<Record<string, string>> = {},
): ApiClientError {
  const messageByStatus: Readonly<Record<number, string>> = {
    401: "The backend rejected this request or the connected user lacks permission.",
    404: "The requested Firefly resource was not found.",
    406: "The backend does not support the requested response format.",
    409: "The request conflicts with the current Firefly data.",
    415: "The backend rejected the request content type.",
    422: "Firefly did not accept this. Check the marked fields.",
  };
  const message =
    messageByStatus[status] ??
    (status >= 500
      ? "Firefly could not complete the request. Check the connection before trying again."
      : "The Firefly request could not be completed.");
  return new ApiClientError(
    message,
    `upstream_${status}`,
    status,
    retryable && (status === 408 || status === 429 || status >= 500),
    Object.keys(fieldMessages),
    fieldMessages,
  );
}

export async function fieldMessagesFromResponse(
  response: Response,
): Promise<Record<string, string>> {
  try {
    const payload: unknown = await response.clone().json();
    if (typeof payload !== "object" || payload === null) return {};
    const errors = (payload as Record<string, unknown>).errors;
    if (typeof errors !== "object" || errors === null || Array.isArray(errors))
      return {};
    return Object.fromEntries(
      Object.entries(errors)
        .filter(([path]) =>
          /^[a-zA-Z][a-zA-Z0-9_-]*(?:(?:\.[a-zA-Z0-9_-]+)|(?:\[\d+\])){0,20}$/.test(
            path,
          ),
        )
        .slice(0, 50)
        .map(([path, value]) => {
          const first: unknown = Array.isArray(value) ? value[0] : value;
          return [
            path,
            typeof first === "string" && first.trim()
              ? /has already been taken/.test(first)
                ? "This is already in use."
                : first.slice(0, 240)
              : "Firefly rejected this field.",
          ];
        }),
    );
  } catch {
    return {};
  }
}
