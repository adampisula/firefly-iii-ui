import type { createApiClient } from "../../lib/api/client.ts";
import {
  mapTransactionList,
  type TransactionList,
} from "../transactions/service.ts";

export type ApiClient = ReturnType<typeof createApiClient>;
export interface RuleGroupRecord {
  id: string;
  title: string;
  description: string | null;
  active: boolean;
  order: number;
}
export interface RuleTriggerRecord {
  id?: string;
  type: string;
  value: string;
  /** Turned around: matches when this is NOT the case. */
  prohibited?: boolean;
  active: boolean;
  stopProcessing: boolean;
}
export interface RuleActionRecord {
  id?: string;
  type: string;
  value: string;
  active: boolean;
  stopProcessing: boolean;
}
export interface RuleRecord {
  id: string;
  title: string;
  description: string | null;
  ruleGroupId: string;
  ruleGroupTitle: string;
  trigger: string;
  strict: boolean;
  stopProcessing: boolean;
  active: boolean;
  triggers: RuleTriggerRecord[];
  actions: RuleActionRecord[];
}

export const RULE_MOMENTS = [
  { value: "store-journal", label: "A transaction is added" },
  { value: "update-journal", label: "A transaction is changed" },
  { value: "manual-activation", label: "Only when I run it" },
] as const;

export type RuleValueKind =
  | "text"
  | "amount"
  | "date"
  | "category"
  | "budget"
  | "tag"
  | "account"
  | "payee"
  | "bill"
  | "goal"
  | "currency"
  | "type"
  | "none";

export interface RuleChoice {
  type: string;
  label: string;
  value: RuleValueKind;
}

/** The conditions people reach for. Others stay as they are when edited. */
export const RULE_TRIGGERS: readonly RuleChoice[] = [
  {
    type: "description_contains",
    label: "Description contains",
    value: "text",
  },
  { type: "description_is", label: "Description is", value: "text" },
  {
    type: "description_starts",
    label: "Description starts with",
    value: "text",
  },
  { type: "description_ends", label: "Description ends with", value: "text" },
  { type: "destination_account_is", label: "Money goes to", value: "payee" },
  {
    type: "destination_account_contains",
    label: "Money goes to a name with",
    value: "text",
  },
  { type: "source_account_is", label: "Money comes from", value: "account" },
  {
    type: "source_account_contains",
    label: "Money comes from a name with",
    value: "text",
  },
  { type: "account_is", label: "Any account is", value: "account" },
  { type: "amount_more", label: "Amount is at least", value: "amount" },
  { type: "amount_less", label: "Amount is at most", value: "amount" },
  { type: "amount_is", label: "Amount is exactly", value: "amount" },
  { type: "transaction_type", label: "Kind is", value: "type" },
  { type: "category_is", label: "Category is", value: "category" },
  { type: "has_no_category", label: "Has no category", value: "none" },
  { type: "budget_is", label: "Budget is", value: "budget" },
  { type: "has_no_budget", label: "Has no budget", value: "none" },
  { type: "tag_is", label: "Tag is", value: "tag" },
  { type: "bill_is", label: "Subscription is", value: "bill" },
  { type: "notes_contains", label: "Notes contain", value: "text" },
  { type: "currency_is", label: "Currency is", value: "currency" },
  { type: "date_after", label: "Date is after", value: "date" },
  { type: "date_before", label: "Date is before", value: "date" },
  { type: "has_attachments", label: "Has a file attached", value: "none" },
];

export const RULE_ACTIONS: readonly RuleChoice[] = [
  { type: "set_category", label: "Set the category to", value: "category" },
  { type: "set_budget", label: "Set the budget to", value: "budget" },
  { type: "add_tag", label: "Add the tag", value: "tag" },
  {
    type: "set_description",
    label: "Change the description to",
    value: "text",
  },
  { type: "link_to_bill", label: "Link to the subscription", value: "bill" },
  {
    type: "set_destination_account",
    label: "Change where money goes to",
    value: "payee",
  },
  {
    type: "set_source_account",
    label: "Change where money comes from to",
    value: "account",
  },
  {
    type: "convert_transfer",
    label: "Make it a transfer with",
    value: "account",
  },
  {
    type: "convert_withdrawal",
    label: "Make it an expense at",
    value: "payee",
  },
  { type: "convert_deposit", label: "Make it income from", value: "payee" },
  { type: "set_notes", label: "Set the notes to", value: "text" },
  { type: "append_notes", label: "Add to the notes", value: "text" },
  { type: "update_piggy", label: "Add to the savings goal", value: "goal" },
  { type: "clear_category", label: "Remove the category", value: "none" },
  { type: "clear_budget", label: "Remove the budget", value: "none" },
  { type: "remove_tag", label: "Remove the tag", value: "tag" },
  { type: "remove_all_tags", label: "Remove all tags", value: "none" },
  { type: "clear_notes", label: "Remove the notes", value: "none" },
  { type: "switch_accounts", label: "Swap the two accounts", value: "none" },
  {
    type: "delete_transaction",
    label: "Delete the transaction",
    value: "none",
  },
];

/** "Description contains", or a readable form of a type we do not list. */
export function ruleChoice(
  choices: readonly RuleChoice[],
  type: string,
): RuleChoice {
  return (
    choices.find((choice) => choice.type === type) ?? {
      type,
      label: type.charAt(0).toUpperCase() + type.slice(1).replaceAll("_", " "),
      value: "text",
    }
  );
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}
function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}
function nullableText(value: unknown): string | null {
  const v = text(value);
  return v || null;
}
function num(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
function bool(value: unknown, fallback = true): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function mapRuleGroups(payload: unknown): RuleGroupRecord[] {
  const root = asRecord(payload);
  const data = Array.isArray(root.data) ? root.data : [];
  return data.flatMap((value) => {
    const r = asRecord(value);
    const a = asRecord(r.attributes);
    const id = text(r.id);
    const title = text(a.title);
    return id && title
      ? [
          {
            id,
            title,
            description: nullableText(a.description),
            active: bool(a.active),
            order: num(a.order),
          },
        ]
      : [];
  });
}
function mapRows(values: unknown): RuleTriggerRecord[] | RuleActionRecord[] {
  const data = Array.isArray(values) ? values : [];
  return data.flatMap((value) => {
    const r = asRecord(value);
    const type = text(r.type);
    if (!type) return [];
    return [
      {
        id: nullableText(r.id) ?? undefined,
        type,
        value: text(r.value),
        ...(r.prohibited === true ? { prohibited: true } : {}),
        active: bool(r.active),
        stopProcessing: bool(r.stop_processing, false),
      },
    ];
  });
}
export function mapRules(payload: unknown): RuleRecord[] {
  const root = asRecord(payload);
  const data = Array.isArray(root.data) ? root.data : [];
  return data.flatMap((value) => {
    const r = asRecord(value);
    const a = asRecord(r.attributes);
    const id = text(r.id);
    const title = text(a.title);
    if (!id || !title) return [];
    return [
      {
        id,
        title,
        description: nullableText(a.description),
        ruleGroupId: text(a.rule_group_id),
        ruleGroupTitle: text(a.rule_group_title),
        trigger: text(a.trigger),
        strict: a.strict === true,
        stopProcessing: a.stop_processing === true,
        active: bool(a.active),
        triggers: mapRows(a.triggers) as RuleTriggerRecord[],
        actions: mapRows(a.actions) as RuleActionRecord[],
      },
    ];
  });
}
export function mapRule(payload: unknown): RuleRecord | null {
  return mapRules({ data: [asRecord(payload).data] })[0] ?? null;
}

export interface RuleDraft {
  title: string;
  description: string;
  ruleGroupId: string;
  trigger: string;
  strict: boolean;
  stopProcessing: boolean;
  active: boolean;
  triggers: RuleTriggerRecord[];
  actions: RuleActionRecord[];
}
export function validateRuleDraft(draft: RuleDraft): {
  ok: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  if (!draft.title.trim()) errors.title = "Give the rule a name.";
  else if (draft.title.trim().length > 100)
    errors.title = "Use 100 characters or fewer.";
  if (!/^\d+$/.test(draft.ruleGroupId)) errors.ruleGroupId = "Choose a group.";
  if (!RULE_MOMENTS.some((moment) => moment.value === draft.trigger))
    errors.trigger = "Choose when the rule runs.";
  if (draft.triggers.length === 0) errors.triggers = "Add a condition.";
  if (draft.actions.length === 0) errors.actions = "Add something to do.";
  for (const [key, rows, choices] of [
    ["triggers", draft.triggers, RULE_TRIGGERS],
    ["actions", draft.actions, RULE_ACTIONS],
  ] as const)
    rows.forEach((row, index) => {
      if (!/^[a-z_]+$/.test(row.type))
        errors[`${key}.${index}.type`] = "Choose one.";
      const known = choices.find((choice) => choice.type === row.type);
      if (known && known.value !== "none" && !row.value.trim())
        errors[`${key}.${index}.value`] = "Fill this in.";
    });
  return { ok: Object.keys(errors).length === 0, errors };
}

export function rulePayload(draft: RuleDraft): Record<string, unknown> {
  const valueless = (choices: readonly RuleChoice[], type: string) =>
    choices.find((choice) => choice.type === type)?.value === "none";
  return {
    title: draft.title.trim(),
    ...(draft.description ? { description: draft.description } : {}),
    rule_group_id: Number(draft.ruleGroupId),
    trigger: draft.trigger,
    strict: draft.strict,
    stop_processing: draft.stopProcessing,
    active: draft.active,
    triggers: draft.triggers.map((row) => ({
      type: row.type,
      // Conditions such as "has no category" still need some value.
      value: valueless(RULE_TRIGGERS, row.type) ? "true" : row.value.trim(),
      prohibited: row.prohibited ?? false,
      active: row.active,
      stop_processing: row.stopProcessing,
    })),
    actions: draft.actions.map((row) => ({
      type: row.type,
      value: valueless(RULE_ACTIONS, row.type) ? "" : row.value.trim(),
      active: row.active,
      stop_processing: row.stopProcessing,
    })),
  };
}

export function ruleGroupPayload(
  title: string,
  description: string,
  active: boolean,
  order: string,
): Record<string, unknown> {
  return {
    title: title.trim(),
    ...(description ? { description } : {}),
    active,
    ...(order ? { order: Number(order) } : {}),
  };
}

export async function listRuleGroups(
  client: ApiClient,
): Promise<RuleGroupRecord[]> {
  const r = await client.request("rule-groups.index", {
    query: { limit: 100 },
  });
  return mapRuleGroups(r.data);
}
export async function listRules(client: ApiClient): Promise<RuleRecord[]> {
  const r = await client.request("rules.index", { query: { limit: 100 } });
  return mapRules(r.data);
}
export async function getRule(
  client: ApiClient,
  id: string,
): Promise<RuleRecord | null> {
  const r = await client.request("rules.show", {
    pathParameters: { rule: id },
  });
  return mapRule(r.data);
}

/** Which transactions the rule would touch right now. Changes nothing. */
export async function ruleMatches(
  client: ApiClient,
  id: string,
): Promise<TransactionList> {
  const response = await client.request("rules.test", {
    pathParameters: { rule: id },
    query: { limit: 25 },
  });
  return mapTransactionList(response.data);
}
