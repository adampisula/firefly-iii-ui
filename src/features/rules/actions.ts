"use server";

import { newId, runAction } from "@/lib/form-action";
import {
  checked,
  FormProblem,
  recordId,
  requireValid,
  value,
  type FormState,
} from "@/lib/forms";
import {
  ruleGroupPayload,
  rulePayload,
  validateRuleDraft,
  type RuleDraft,
} from "./service";

export async function saveRuleAction(
  id: string | null,
  draft: RuleDraft,
): Promise<FormState> {
  return runAction(async (client) => {
    if (id !== null && !/^\d+$/.test(id))
      throw new FormProblem("This rule cannot be changed. Reload the page.");
    // Every rule lives in a group; the first rule brings its own.
    const first = draft.ruleGroupId === "";
    requireValid(
      validateRuleDraft(first ? { ...draft, ruleGroupId: "0" } : draft),
    );
    if (first) {
      const group = await client.request("rule-groups.store", {
        body: ruleGroupPayload("My rules", "", true, ""),
      });
      draft = { ...draft, ruleGroupId: newId(group.data) };
    }
    const body = rulePayload(draft);
    if (id) {
      await client.request("rules.update", {
        pathParameters: { rule: id },
        body,
      });
      return { message: "Rule saved", href: `/rules/${id}` };
    }
    const response = await client.request("rules.store", { body });
    return {
      message: `${draft.title.trim()} added`,
      href: `/rules/${newId(response.data)}`,
    };
  });
}

export async function deleteRuleAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    await client.request("rules.delete", {
      pathParameters: { rule: recordId(form) },
    });
    return { message: "Rule deleted", href: "/rules" };
  });
}

/** Applies a rule to transactions that already exist. */
export async function triggerRuleAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const start = value(form, "start");
    const end = value(form, "end");
    await client.request("rules.trigger", {
      pathParameters: { rule: recordId(form) },
      ...(start && end ? { query: { start, end } } : {}),
      body: {},
    });
    return { message: "Rule applied" };
  });
}

export async function saveRuleGroupAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const title = value(form, "title").trim();
    if (!title)
      throw new FormProblem("Check the marked fields.", {
        title: "Give the group a name.",
      });
    const body = ruleGroupPayload(
      title,
      value(form, "description"),
      checked(form, "active", true),
      "",
    );
    if (form.get("id")) {
      await client.request("rule-groups.update", {
        pathParameters: { ruleGroup: recordId(form) },
        body,
      });
      return { message: "Group saved" };
    }
    await client.request("rule-groups.store", { body });
    return { message: `${title} added` };
  });
}

export async function deleteRuleGroupAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    await client.request("rule-groups.delete", {
      pathParameters: { ruleGroup: recordId(form) },
    });
    return { message: "Group deleted", href: "/rules" };
  });
}
