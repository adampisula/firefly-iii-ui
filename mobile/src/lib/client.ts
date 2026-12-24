import { randomUUID } from "expo-crypto";
import {
  ApiClientError,
  createPhoneClient,
  SUPPORTED_BACKEND_VERSION,
  type ApiClient,
  WrongVersionError,
} from "./api";
import { refreshTokens } from "./oauth";
import { getSession, saveSession, type Session } from "./session";
import { createStore } from "./store";

/** Set when Firefly refused the sign-in, so the app can ask to reconnect. */
export const rejected = createStore(false);

let refreshing: Promise<string> | null = null;

async function freshToken(): Promise<string> {
  const session = getSession();
  if (!session)
    throw new ApiClientError("Connect to your Firefly.", "missing_credential");
  if (session.auth.kind === "token") return session.auth.token;
  if (session.auth.expiresAt > Date.now() + 60_000) return session.auth.access;
  const auth = session.auth;
  // A refresh token works once, so everyone waits for the same request.
  refreshing ??= (async () => {
    try {
      const next = await refreshTokens(session.origin, auth);
      await saveSession({ ...session, auth: next });
      return next.access;
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "sign_in_refused")
        rejected.set(true);
      throw error;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

let current: { identity: string; client: ApiClient } | null = null;

/** The client for the connected Firefly. */
export function api(): ApiClient {
  const session = getSession();
  if (!session)
    throw new ApiClientError("Connect to your Firefly.", "missing_credential");
  if (current?.identity !== session.identity)
    current = {
      identity: session.identity,
      client: createPhoneClient({
        origin: session.origin,
        getToken: freshToken,
        onRejected: () => rejected.set(true),
      }),
    };
  return current.client;
}

/** Checks the version and the account before anything is kept. */
export async function connect(
  origin: string,
  auth: Session["auth"],
  /** Kept when the same account signs in again. */
  identity = randomUUID(),
): Promise<void> {
  const token = auth.kind === "token" ? auth.token : auth.access;
  const client = createPhoneClient({ origin, getToken: async () => token });
  const about = await client
    .request<{ data?: { version?: string } }>("about.index")
    .catch((error: unknown) => {
      if (error instanceof ApiClientError && error.status === 401)
        throw new ApiClientError(
          "Firefly did not accept this token. Create a new one and paste all of it.",
          "sign_in_refused",
          401,
        );
      if (error instanceof ApiClientError && error.status === 404)
        throw new WrongVersionError("There is no Firefly III at this address.");
      throw error;
    });
  const version = about.data?.data?.version;
  if (version !== SUPPORTED_BACKEND_VERSION)
    throw new WrongVersionError(
      typeof version === "string"
        ? `Your server runs Firefly III ${version}. This app needs ${SUPPORTED_BACKEND_VERSION}.`
        : "There is no Firefly III at this address.",
    );
  const user = await client.request<{
    data?: { attributes?: { email?: string; blocked?: boolean } };
  }>("about.user");
  const attributes = user.data?.data?.attributes;
  if (attributes?.blocked)
    throw new WrongVersionError("This Firefly account is blocked.");
  const email = attributes?.email ?? "";
  const before = getSession();
  // What is kept on the phone must not end up in someone else's Firefly.
  if (before?.identity === identity && before.email && before.email !== email)
    throw new WrongVersionError(
      "This sign-in is for another account. Disconnect this phone first.",
    );
  rejected.set(false);
  await saveSession({
    origin,
    auth,
    email,
    identity,
  });
}
