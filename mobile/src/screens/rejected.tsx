import { useState, useSyncExternalStore } from "react";
import { connect, rejected } from "@/lib/client";
import { explain } from "@/lib/api";
import { signIn } from "@/lib/oauth";
import { queryClient } from "@/lib/query";
import { useSession } from "@/lib/session";
import { Button, T } from "@/ui/kit";
import { Field } from "@/ui/fields";
import { Sheet } from "@/ui/sheet";

/** Firefly no longer accepts the sign-in: renew it without losing anything. */
export function Rejected() {
  const session = useSession();
  const shown = useSyncExternalStore(rejected.subscribe, rejected.get);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  if (!session) return null;
  const oauth = session.auth.kind === "oauth" ? session.auth : null;
  const renew = async () => {
    setBusy(true);
    setProblem("");
    try {
      const auth = oauth
        ? await signIn(session.origin, oauth.clientId)
        : { kind: "token" as const, token: token.replace(/\s/g, "") };
      if (!auth) return;
      await connect(session.origin, auth, session.identity);
      setToken("");
      void queryClient.refetchQueries({ type: "active" });
    } catch (error) {
      setProblem(explain(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet
      open={shown}
      onClose={() => rejected.set(false)}
      title="Sign in again"
    >
      <T muted>
        Your Firefly no longer accepts this sign-in. It may have expired or been
        removed. What is waiting on this phone stays here.
      </T>
      {oauth ? null : (
        <Field
          label="New access token"
          value={token}
          onChange={setToken}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />
      )}
      {problem ? (
        <T weight="600" accessibilityLiveRegion="polite">
          {problem}
        </T>
      ) : null}
      <Button
        kind="primary"
        label={oauth ? "Sign in with the browser" : "Connect"}
        busy={busy}
        disabled={!oauth && !token.trim()}
        onPress={() => void renew()}
      />
    </Sheet>
  );
}
