import * as Crypto from "expo-crypto";
import * as WebBrowser from "expo-web-browser";
import { ApiClientError, send } from "./api";
import type { Session } from "./session";

export const REDIRECT = "fireflyphone://signed-in";

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");

type OauthTokens = Extract<Session["auth"], { kind: "oauth" }>;

const form = (values: Record<string, string>) =>
  Object.entries(values)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join("&");

async function tokens(
  origin: string,
  clientId: string,
  values: Record<string, string>,
): Promise<OauthTokens> {
  const response = await send(`${origin}/oauth/token`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form({ client_id: clientId, ...values }),
  });
  if (!response.ok)
    throw new ApiClientError(
      "Firefly did not accept this sign-in. Check the client ID and connect again.",
      "sign_in_refused",
      response.status,
    );
  const data = (await response.json()) as {
    access_token: string;
    refresh_token: string;
    expires_in: number;
  };
  return {
    kind: "oauth",
    clientId,
    access: data.access_token,
    refresh: data.refresh_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };
}

/** Signs in on Firefly's own page. The app never sees the password. */
export async function signIn(
  origin: string,
  clientId: string,
): Promise<OauthTokens | null> {
  const verifier = base64url(Crypto.getRandomBytes(48));
  const state = base64url(Crypto.getRandomBytes(24));
  const digest = await Crypto.digest(
    Crypto.CryptoDigestAlgorithm.SHA256,
    new TextEncoder().encode(verifier),
  );
  const query = form({
    client_id: clientId,
    redirect_uri: REDIRECT,
    response_type: "code",
    scope: "",
    state,
    code_challenge: base64url(new Uint8Array(digest)),
    code_challenge_method: "S256",
  });
  const result = await WebBrowser.openAuthSessionAsync(
    `${origin}/oauth/authorize?${query}`,
    REDIRECT,
  );
  if (result.type !== "success") return null;
  const answer = new Map(
    (result.url.split("?")[1] ?? "")
      .split("#")[0]
      .split("&")
      .map((pair) => {
        const [key, value = ""] = pair.split("=");
        return [key, decodeURIComponent(value)] as const;
      }),
  );
  if (answer.get("state") !== state)
    throw new ApiClientError(
      "The answer did not belong to this sign-in. Try again.",
      "sign_in_mismatch",
    );
  const code = answer.get("code");
  if (!code) return null;
  return tokens(origin, clientId, {
    grant_type: "authorization_code",
    redirect_uri: REDIRECT,
    code,
    code_verifier: verifier,
  });
}

export const refreshTokens = (origin: string, auth: OauthTokens) =>
  tokens(origin, auth.clientId, {
    grant_type: "refresh_token",
    refresh_token: auth.refresh,
    scope: "",
  });
