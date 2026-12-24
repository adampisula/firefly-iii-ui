import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import type { EntryOptions } from "../../../../src/features/entry/draft.ts";
import {
  getRule,
  RULE_ACTIONS,
  RULE_MOMENTS,
  RULE_TRIGGERS,
  ruleChoice,
  ruleGroupPayload,
  ruleMatches,
  rulePayload,
  validateRuleDraft,
  listRuleGroups,
  type RuleChoice,
  type RuleRecord,
  type RuleValueKind,
} from "../../../../src/features/rules/service.ts";
import { toFeed } from "../../../../src/features/transactions/query.ts";
import type { FeedItem } from "../../../../src/features/transactions/feed.ts";
import { requireValid } from "../../../../src/lib/forms.ts";
import { useChoices } from "@/lib/loaders";
import { useChange, useRead } from "@/lib/query";
import { FeedList } from "@/ui/feed";
import { Field, Select, Toggle } from "@/ui/fields";
import { FormScreen } from "@/ui/form";
import { Button, Card, IconButton, Row, Section, SubHead, T } from "@/ui/kit";
import { Loaded, Screen } from "@/ui/screen";
import { Sheet } from "@/ui/sheet";

interface Line {
  type: string;
  value: string;
  prohibited?: boolean;
  active: boolean;
  stopProcessing: boolean;
}
const line = (type: string, value = ""): Line => ({
  type,
  value,
  active: true,
  stopProcessing: false,
});

export default function EditRule() {
  const params = useLocalSearchParams<{
    id?: string;
    payee?: string;
    category?: string;
  }>();
  const read = useRead(
    ["rule", params.id],
    (client) => getRule(client, params.id ?? ""),
    {
      enabled: Boolean(params.id),
    },
  );
  const choices = useChoices();
  if ((params.id && !read.data) || !choices.data)
    return (
      <Screen>
        <SubHead title="Rule" close />
        <Loaded read={choices.data ? read : choices}>{() => null}</Loaded>
      </Screen>
    );
  return (
    <Form
      rule={read.data ?? undefined}
      options={choices.data}
      payee={params.payee}
      category={params.category}
    />
  );
}

function Form({
  rule,
  options,
  payee = "",
  category = "",
}: {
  rule?: RuleRecord;
  options: EntryOptions;
  payee?: string;
  category?: string;
}) {
  const change = useChange();
  const { errors } = change;
  const [title, setTitle] = useState(
    rule?.title ?? (payee ? `${payee}: ${category}`.slice(0, 100) : ""),
  );
  const [moment, setMoment] = useState(rule?.trigger ?? "store-journal");
  const [strict, setStrict] = useState(rule?.strict ?? true);
  const [triggers, setTriggers] = useState<Line[]>(
    rule?.triggers ??
      (payee
        ? [line("destination_account_is", payee)]
        : [line("description_contains")]),
  );
  const [actions, setActions] = useState<Line[]>(
    rule?.actions ?? [line("set_category", category)],
  );
  const [matches, setMatches] = useState<FeedItem[] | null>(null);
  const [applying, setApplying] = useState(false);

  return (
    <FormScreen
      title={rule ? "Edit rule" : "New rule"}
      change={change}
      saved={rule ? "Rule saved" : "Rule added"}
      onSave={async (client) => {
        const draft = {
          title,
          description: rule?.description ?? "",
          ruleGroupId: rule?.ruleGroupId ?? "0",
          trigger: moment,
          strict,
          stopProcessing: rule?.stopProcessing ?? false,
          active: rule?.active ?? true,
          triggers,
          actions,
        };
        requireValid(validateRuleDraft(draft));
        if (rule) {
          await client.request("rules.update", {
            pathParameters: { rule: rule.id },
            body: rulePayload(draft),
          });
          return;
        }
        // Every rule lives in a group; the first rule brings its own.
        let group = (await listRuleGroups(client))[0]?.id;
        if (!group) {
          const created = await client.request<{ data?: { id?: string } }>(
            "rule-groups.store",
            { body: ruleGroupPayload("My rules", "", true, "") },
          );
          group = created.data?.data?.id ?? "";
        }
        await client.request("rules.store", {
          body: rulePayload({ ...draft, ruleGroupId: group }),
        });
      }}
      remove={
        rule
          ? {
              label: "Delete rule",
              text: "Transactions it already changed stay as they are.",
              done: "Rule deleted",
              to: "/rules",
              run: (client) =>
                client.request("rules.delete", {
                  pathParameters: { rule: rule.id },
                }),
            }
          : undefined
      }
    >
      <Field
        label="Name"
        value={title}
        onChange={setTitle}
        error={errors.title}
        placeholder="Groceries at Fresh Market"
      />
      <Select
        label="Runs when"
        value={moment}
        options={RULE_MOMENTS}
        onChange={setMoment}
      />
      <Lines
        title="If"
        name="triggers"
        choices={RULE_TRIGGERS}
        lines={triggers}
        onChange={setTriggers}
        errors={errors}
        options={options}
        add="Add a condition"
      />
      {triggers.length > 1 ? (
        <Toggle
          label="All conditions must fit"
          note={strict ? "Every one of them" : "One is enough"}
          value={strict}
          onChange={setStrict}
        />
      ) : null}
      <Lines
        title="Then"
        name="actions"
        choices={RULE_ACTIONS}
        lines={actions}
        onChange={setActions}
        errors={errors}
        options={options}
        add="Add something to do"
      />
      {rule ? (
        <Button
          label="Try it on past transactions"
          busy={change.busy}
          onPress={() => {
            let found: FeedItem[] = [];
            void change
              .run(async (client) => {
                found = toFeed(await ruleMatches(client, rule.id)).items;
              })
              .then(({ ok }) => ok && setMatches(found));
          }}
        />
      ) : null}
      <Sheet
        open={matches !== null}
        onClose={() => setMatches(null)}
        title={
          matches?.length ? "These would change" : "Nothing fits this rule"
        }
      >
        {matches?.length ? (
          <>
            <T muted>
              Based on the rule as it was last saved. Showing at most 25;
              running it can touch more.
            </T>
            <Card style={{ paddingVertical: 6 }}>
              <View pointerEvents="none">
                <FeedList items={matches} />
              </View>
            </Card>
            <Button
              kind="primary"
              label="Run it on all of them"
              busy={applying}
              onPress={() => {
                setApplying(true);
                void change
                  .run(
                    (client) =>
                      client.request("rules.trigger", {
                        pathParameters: { rule: rule?.id ?? "" },
                        body: {},
                      }),
                    "Rule applied",
                  )
                  .then(() => {
                    setApplying(false);
                    setMatches(null);
                  });
              }}
            />
          </>
        ) : (
          <T muted>Change the conditions, save, and try again.</T>
        )}
      </Sheet>
    </FormScreen>
  );
}

function names(kind: RuleValueKind, options: EntryOptions): string[] | null {
  const name = (item: { name: string }) => item.name;
  switch (kind) {
    case "category":
      return [...options.categories];
    case "budget":
      return options.budgets.map(name);
    case "tag":
      return [...options.tags];
    case "bill":
      return options.bills.map(name);
    case "account":
      return [...options.accounts, ...options.payers].map(name);
    case "payee":
      return [...options.payees, ...options.payers].map(name);
    case "currency":
      return options.currencies.map((item) => item.code);
    case "type":
      return ["withdrawal", "deposit", "transfer"];
    default:
      return null;
  }
}

function Lines({
  title,
  name,
  choices,
  lines,
  onChange,
  errors,
  options,
  add,
}: {
  title: string;
  name: "triggers" | "actions";
  choices: readonly RuleChoice[];
  lines: readonly Line[];
  onChange: (lines: Line[]) => void;
  errors: Record<string, string>;
  options: EntryOptions;
  add: string;
}) {
  const set = (index: number, patch: Partial<Line>) =>
    onChange(
      lines.map((item, at) => (at === index ? { ...item, ...patch } : item)),
    );
  return (
    <>
      <Section title={title} />
      {lines.map((item, index) => {
        const choice = ruleChoice(choices, item.type);
        const known = names(choice.value, options);
        return (
          <Card key={index} style={{ gap: 10 }}>
            <Row style={{ alignItems: "flex-end" }}>
              <View style={{ flex: 1 }}>
                <Select
                  label={`${title} ${lines.length > 1 ? index + 1 : ""}`.trim()}
                  value={item.type}
                  text={choice.label}
                  options={choices.map((entry) => ({
                    value: entry.type,
                    label: entry.label,
                  }))}
                  onChange={(type) => set(index, { type, value: "" })}
                />
              </View>
              {lines.length > 1 ? (
                <IconButton
                  bare
                  icon="trash"
                  label={`Remove line ${index + 1}`}
                  onPress={() =>
                    onChange(lines.filter((_, at) => at !== index))
                  }
                />
              ) : null}
            </Row>
            {item.prohibited ? (
              <T size={14} muted>
                Turned around: only when this is not so.
              </T>
            ) : null}
            {choice.value === "none" ? null : known ? (
              <Select
                label="Value"
                value={item.value}
                text={item.value}
                options={known.map((entry) => ({ value: entry, label: entry }))}
                onChange={(value) => set(index, { value })}
                create={
                  ["category", "tag", "payee"].includes(choice.value)
                    ? (entry) => `Use “${entry}”`
                    : undefined
                }
                error={errors[`${name}.${index}.value`]}
              />
            ) : (
              <Field
                label="Value"
                value={item.value}
                onChange={(value) => set(index, { value })}
                error={errors[`${name}.${index}.value`]}
                inputMode={choice.value === "amount" ? "decimal" : "text"}
                placeholder={choice.value === "date" ? "2026-12-24" : undefined}
              />
            )}
          </Card>
        );
      })}
      <Button
        icon="plus"
        label={add}
        onPress={() =>
          onChange([
            ...lines,
            line(name === "triggers" ? "description_contains" : "add_tag"),
          ])
        }
      />
    </>
  );
}
