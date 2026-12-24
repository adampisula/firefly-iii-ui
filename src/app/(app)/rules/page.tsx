import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead } from "@/components/kit/page";
import { SheetButton } from "@/components/kit/sheet-button";
import { Icon } from "@/components/ui/icon";
import { DeleteRuleGroup, RuleGroupForm } from "@/features/rules/rule-editor";
import {
  listRuleGroups,
  listRules,
  RULE_ACTIONS,
  RULE_TRIGGERS,
  ruleChoice,
  type RuleChoice,
  type RuleRecord,
} from "@/features/rules/service";
import { openPage } from "@/lib/page-context";

export const metadata: Metadata = { title: "Rules" };

function phrase(
  choices: readonly RuleChoice[],
  row: { type: string; value: string; prohibited?: boolean },
): string {
  const choice = ruleChoice(choices, row.type);
  const label = choice.label.charAt(0).toLowerCase() + choice.label.slice(1);
  return `${row.prohibited ? "not: " : ""}${label}${choice.value === "none" ? "" : ` “${row.value}”`}`;
}

function describe(rule: RuleRecord): string {
  const when = rule.triggers
    .map((row) => phrase(RULE_TRIGGERS, row))
    .join(rule.strict ? " and " : " or ");
  const then = rule.actions.map((row) => phrase(RULE_ACTIONS, row)).join(", ");
  return `If ${when}: ${then}`;
}

export default async function RulesPage() {
  const { client } = await openPage();
  const [groups, rules] = await Promise.all([
    listRuleGroups(client),
    listRules(client),
  ]);
  const add = (
    <Link className="k-btn" href="/rules/new">
      <Icon name="plus" size={17} />
      Add rule
    </Link>
  );
  return (
    <div className="k-page">
      <PageHead
        title="Rules"
        lede="Sort new transactions by themselves, for example by payee."
      >
        <SheetButton label="Add group">
          <RuleGroupForm />
        </SheetButton>
        {add}
      </PageHead>
      {groups.length === 0 ? (
        <section className="k-card">
          <Empty icon="bolt" title="No rules yet" action={add}>
            Always the same category for the same shop? Let a rule do it.
          </Empty>
        </section>
      ) : (
        groups.map((group) => {
          const own = rules.filter((rule) => rule.ruleGroupId === group.id);
          return (
            <section className="k-card k-card--flush" key={group.id}>
              <div className="k-card__head">
                <div>
                  <h2>{group.title}</h2>
                  {group.active ? null : <p>This group is turned off</p>}
                </div>
                <div className="k-actions">
                  <SheetButton
                    label="Edit"
                    title={`Edit ${group.title}`}
                    icon="edit"
                    className="k-btn k-btn--ghost k-btn--sm"
                  >
                    <RuleGroupForm group={group} />
                  </SheetButton>
                  <DeleteRuleGroup group={group} />
                </div>
              </div>
              {own.length === 0 ? (
                <p className="k-hint k-pad">No rules in this group.</p>
              ) : (
                <ul className="k-list">
                  {own.map((rule) => (
                    <li className="k-item" key={rule.id}>
                      <span
                        className="k-ico"
                        aria-hidden="true"
                        data-tone={
                          rule.active && group.active ? "accent" : undefined
                        }
                      >
                        <Icon name="bolt" size={19} />
                      </span>
                      <div className="k-item__main">
                        <Link
                          className="k-item__title"
                          href={`/rules/${rule.id}`}
                        >
                          {rule.title}
                        </Link>
                        <div className="k-item__sub">
                          <span>{describe(rule)}</span>
                        </div>
                      </div>
                      <div className="k-item__end">
                        {rule.active ? null : (
                          <span className="k-badge">Off</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}
