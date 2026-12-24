"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ConnectForm({
  backendPublicUrl,
}: {
  backendPublicUrl: string | null;
}) {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  async function connect(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setWorking(true);
    try {
      const response = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pat: token }),
      });
      const payload = (await response.json()) as { error?: string };
      if (response.ok) {
        setToken("");
        router.replace("/");
        router.refresh();
        return;
      }
      setError(payload.error ?? "The token could not be verified.");
    } catch {
      setError("The server could not be reached. Try again in a moment.");
    }
    setWorking(false);
  }

  return (
    <form className="k-form" onSubmit={connect}>
      <p className="k-muted" style={{ margin: 0 }}>
        Paste a personal access token from your own Firefly III server.
      </p>
      <div className="k-field">
        <label htmlFor="pat">Personal access token</label>
        <input
          className="k-input"
          id="pat"
          type="password"
          autoComplete="off"
          spellCheck={false}
          required
          autoFocus
          value={token}
          onChange={(event) => setToken(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "pat-error" : "pat-hint"}
        />
        {error ? (
          <p className="k-error" id="pat-error" role="alert">
            {error}
          </p>
        ) : null}
        <p className="k-hint" id="pat-hint">
          It is encrypted in a cookie only this server can read, and lasts while
          you keep using the app.
        </p>
      </div>
      <button
        className="k-btn k-btn--primary"
        type="submit"
        disabled={working || token.trim().length === 0}
      >
        {working ? "Connecting…" : "Connect"}
      </button>
      {backendPublicUrl ? (
        <p className="k-hint">
          No token yet?{" "}
          <a href={`${backendPublicUrl}/profile/oauth`}>
            Create one in your Firefly III profile
          </a>
          .
        </p>
      ) : null}
    </form>
  );
}

export function DisconnectButton() {
  const router = useRouter();
  return (
    <button
      className="k-btn"
      type="button"
      onClick={async () => {
        await fetch("/api/auth/session", { method: "DELETE" });
        router.refresh();
      }}
    >
      Use another token
    </button>
  );
}
