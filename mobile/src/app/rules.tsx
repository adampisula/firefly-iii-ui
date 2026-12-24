import { router } from "expo-router";
import {
  listRules,
  RULE_ACTIONS,
  RULE_TRIGGERS,
  ruleChoice,
  type RuleRecord,
} from "../../../src/features/rules/service.ts";
import { useChange, useRead } from "@/lib/query";
import { useColors } from "@/theme";
import {
  Button,
  Card,
  Empty,
  IconButton,
  Press,
  Row,
  SubHead,
  T,
} from "@/ui/kit";
import { Loaded, Screen, StaleNote } from "@/ui/screen";
import { Switch, View } from "react-native";

export function describe(rule: RuleRecord): string {
  const phrase = (
    choices: typeof RULE_TRIGGERS,
    rows: readonly { type: string; value: string }[],
  ) =>
    rows
      .map((row) => {
        const choice = ruleChoice(choices, row.type);
        const text =
          choice.label.charAt(0).toLowerCase() + choice.label.slice(1);
        return choice.value === "none" ? text : `${text} “${row.value}”`;
      })
      .join(", ");
  return `When ${phrase(RULE_TRIGGERS, rule.triggers)}: ${phrase(RULE_ACTIONS, rule.actions)}`;
}

export default function Rules() {
  const c = useColors();
  const read = useRead(["rules"], listRules, { keep: true });
  const { run } = useChange();
  return (
    <Screen reads={[read]}>
      <SubHead title="Rules">
        <IconButton
          bare
          icon="plus"
          label="Add a rule"
          onPress={() => router.push("/rule/edit")}
        />
      </SubHead>
      <StaleNote reads={[read]} />
      <Loaded read={read}>
        {(rules) =>
          rules.length === 0 ? (
            <Empty
              icon="rule"
              title="Let Firefly do the sorting"
              text="A rule gives new transactions a category, budget or tag for you."
            >
              <Button
                kind="primary"
                label="Add a rule"
                onPress={() => router.push("/rule/edit")}
              />
            </Empty>
          ) : (
            <Card style={{ paddingVertical: 4 }}>
              {rules.map((rule, index) => (
                <Row
                  key={rule.id}
                  style={{
                    borderTopWidth: index ? 1 : 0,
                    borderColor: c.line,
                    paddingVertical: 10,
                  }}
                >
                  <Press
                    onPress={() =>
                      router.push({
                        pathname: "/rule/edit",
                        params: { id: rule.id },
                      })
                    }
                    style={{ flex: 1, minHeight: 44, justifyContent: "center" }}
                  >
                    <View>
                      <T weight="600">{rule.title}</T>
                      <T size={14} muted>
                        {describe(rule)}
                      </T>
                    </View>
                  </Press>
                  <Switch
                    value={rule.active}
                    accessibilityLabel={`${rule.title} in use`}
                    trackColor={{ true: c.accent, false: c.line }}
                    thumbColor={rule.active ? "#ffffff" : c.muted}
                    onValueChange={(active) =>
                      void run(
                        (client) =>
                          client.request("rules.update", {
                            pathParameters: { rule: rule.id },
                            body: { active },
                          }),
                        active ? "Rule turned on" : "Rule turned off",
                      )
                    }
                  />
                </Row>
              ))}
            </Card>
          )
        }
      </Loaded>
    </Screen>
  );
}
