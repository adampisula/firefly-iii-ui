import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { View } from "react-native";
import { explain } from "@/lib/api";
import { connect } from "@/lib/client";
import { REDIRECT, signIn } from "@/lib/oauth";
import { readAddress } from "@/lib/server";
import { useColors } from "@/theme";
import { Field } from "@/ui/fields";
import { Icon } from "@/ui/icon";
import { Button, Card, Row, Segments, T } from "@/ui/kit";
import { Screen } from "@/ui/screen";
import { Sheet } from "@/ui/sheet";

type Way = "token" | "browser";

export default function Connect() {
  const c = useColors();
  const [address, setAddress] = useState("");
  const [way, setWay] = useState<Way>("token");
  const [token, setToken] = useState("");
  const [clientId, setClientId] = useState("");
  const [problem, setProblem] = useState<{ at: string; text: string }>();
  const [warn, setWarn] = useState(false);
  const [busy, setBusy] = useState(false);

  const go = async (insecureOk = false) => {
    const server = readAddress(address);
    if (!server.ok) return setProblem({ at: "address", text: server.message });
    if (way === "token" && !token.trim())
      return setProblem({ at: "token", text: "Paste your access token." });
    if (way === "browser" && !clientId.trim())
      return setProblem({ at: "client", text: "Enter the client ID." });
    setProblem(undefined);
    if (server.insecure && !insecureOk) return setWarn(true);
    setWarn(false);
    setBusy(true);
    try {
      const auth =
        way === "token"
          ? { kind: "token" as const, token: token.replace(/\s/g, "") }
          : await signIn(server.origin, clientId.trim());
      if (auth) await connect(server.origin, auth);
    } catch (error) {
      setProblem({ at: "form", text: explain(error) });
    } finally {
      setBusy(false);
    }
  };
  const server = readAddress(address);
  const profile = () => {
    if (!server.ok)
      return setProblem({ at: "address", text: "Enter the address first." });
    void WebBrowser.openBrowserAsync(`${server.origin}/profile`);
  };

  return (
    <Screen>
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 21,
          marginTop: 28,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: c.accent,
        }}
      >
        <Icon name="wallet" size={34} color={c.on} />
      </View>
      <T accessibilityRole="header" size={34} weight="700">
        Connect to your Firefly
      </T>
      <T size={17} muted>
        Your money data stays on your own server. The app talks to nothing else.
      </T>
      <Field
        label="Address"
        value={address}
        onChange={setAddress}
        placeholder="https://firefly.example.com"
        error={problem?.at === "address" ? problem.text : undefined}
        inputMode="url"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Segments<Way>
        options={[
          { value: "token", label: "Access token" },
          { value: "browser", label: "Browser sign-in" },
        ]}
        value={way}
        onChange={(next) => {
          setWay(next);
          setProblem(undefined);
        }}
      />
      {way === "token" ? (
        <Field
          label="Access token"
          hint="In Firefly: Options, Profile, OAuth, Create new token."
          value={token}
          onChange={setToken}
          error={problem?.at === "token" ? problem.text : undefined}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />
      ) : (
        <Field
          label="Client ID"
          hint={`In Firefly: Options, Profile, OAuth, Create new client. Use ${REDIRECT} as redirect URL and leave "confidential" off.`}
          value={clientId}
          onChange={setClientId}
          error={problem?.at === "client" ? problem.text : undefined}
          autoCapitalize="none"
          autoCorrect={false}
        />
      )}
      {problem?.at === "form" ? (
        <Card>
          <T weight="600" color={c.bad} accessibilityLiveRegion="polite">
            {problem.text}
          </T>
        </Card>
      ) : null}
      <Button
        kind="primary"
        label={way === "token" ? "Connect" : "Sign in with the browser"}
        busy={busy}
        onPress={() => void go()}
      />
      <Button label="Open my Firefly profile" onPress={profile} />
      <Row style={{ alignItems: "flex-start", marginTop: 8 }}>
        <Icon name="lock" color={c.accent} />
        <T size={15} muted style={{ flex: 1 }}>
          Your sign-in is kept in the phone’s secure storage and can be removed
          at any time.
        </T>
      </Row>
      <Sheet
        open={warn}
        onClose={() => setWarn(false)}
        title="This address is not encrypted"
      >
        <T muted>
          With http:// anyone on the same network can read your sign-in and your
          figures. Only go on when you trust the whole way there, such as your
          own home network or a VPN.
        </T>
        <Button
          label="Connect anyway"
          kind="danger"
          onPress={() => void go(true)}
        />
        <Button label="Change the address" onPress={() => setWarn(false)} />
      </Sheet>
    </Screen>
  );
}
