import * as LocalAuthentication from "expo-local-authentication";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Modal, View } from "react-native";
import { disconnect } from "@/lib/leave";
import { getSettings, useSettings } from "@/lib/settings";
import { useSession } from "@/lib/session";
import { useColors } from "@/theme";
import { Icon } from "@/ui/icon";
import { Button, T } from "@/ui/kit";

export async function askOwner(): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: "Unlock Firefly",
    cancelLabel: "Cancel",
  });
  return result.success;
}

/** The phone itself has no code any more, so there is nothing to check. */
const phoneIsOpen = async () =>
  (await LocalAuthentication.getEnrolledLevelAsync()) ===
  LocalAuthentication.SecurityLevel.NONE;

/** Covers everything, open sheets included, until the owner is back. */
export function Lock() {
  const session = useSession();
  const { lock } = useSettings();
  const c = useColors();
  const [state, setState] = useState<"open" | "covered" | "locked">(
    lock ? "locked" : "open",
  );
  const [stuck, setStuck] = useState(false);
  const asking = useRef(false);
  const leftAt = useRef(0);

  const unlock = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    try {
      if (await askOwner()) {
        setState("open");
        setStuck(false);
      } else setStuck(await phoneIsOpen());
    } finally {
      asking.current = false;
    }
  }, []);

  useEffect(() => {
    if (state === "locked" && AppState.currentState === "active") void unlock();
  }, [state, unlock]);

  useEffect(() => {
    const listener = AppState.addEventListener("change", (next) => {
      // The phone's own unlock screen also counts as leaving the app.
      if (asking.current || !getSettings().lock) return;
      if (next === "background") {
        leftAt.current = Date.now();
        setState((now) => (now === "open" ? "covered" : now));
      } else if (next === "active") {
        const away = (Date.now() - leftAt.current) / 1000;
        setState((now) =>
          now !== "covered"
            ? now
            : away >= getSettings().lockAfter
              ? "locked"
              : "open",
        );
      }
    });
    return () => listener.remove();
  }, []);

  if (!session || !lock || state === "open") return null;
  return (
    <Modal visible animationType="none" onRequestClose={() => undefined}>
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: 16,
          padding: 32,
          backgroundColor: c.bg,
        }}
      >
        <Icon name="lock" size={40} color={c.accent} />
        <T size={24} weight="700">
          Firefly is locked
        </T>
        {stuck ? (
          <T muted style={{ textAlign: "center" }}>
            This phone no longer has a code, face or finger to unlock with. Set
            one in the phone's settings and try again, or disconnect and sign in
            to your Firefly again. Payments still waiting here are lost then.
          </T>
        ) : null}
        {state === "locked" ? (
          <Button
            kind="primary"
            label="Unlock"
            onPress={() => void unlock()}
            style={{ alignSelf: "stretch" }}
          />
        ) : null}
        {stuck ? (
          <Button
            kind="danger"
            label="Disconnect this phone"
            onPress={() =>
              void disconnect().then(() => {
                setState("open");
                setStuck(false);
              })
            }
            style={{ alignSelf: "stretch" }}
          />
        ) : null}
      </View>
    </Modal>
  );
}
