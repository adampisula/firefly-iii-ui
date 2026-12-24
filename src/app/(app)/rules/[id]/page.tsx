import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/kit/page";
import { ruleNames } from "@/features/rules/names";
import {
  ApplyRule,
  DeleteRule,
  RuleEditor,
} from "@/features/rules/rule-editor";
import { getRule, listRuleGroups, ruleMatches } from "@/features/rules/service";
import { FeedList } from "@/features/transactions/feed-list";
import { toFeed } from "@/features/transactions/query";
import { openPage, settle } from "@/lib/page-context";

export const metadata: Metadata = { title: "Rule" };

export default async function RulePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const { client, today } = await openPage();
  const [rule, groups, names, matches] = await Promise.all([
    getRule(client, id),
    listRuleGroups(client),
    ruleNames(client),
    settle(ruleMatches(client, id).then(toFeed), null),
  ]);
  if (!rule) notFound();
  return (
    <div className="k-page k-narrow">
      <PageHead
        title={rule.title}
        lede={rule.active ? undefined : "Turned off"}
        back={{ href: "/rules", label: "Rules" }}
      >
        <DeleteRule id={id} title={rule.title} />
      </PageHead>
      <section className="k-card">
        <RuleEditor
          key={JSON.stringify(rule)}
          id={id}
          initial={{ ...rule, description: rule.description ?? "" }}
          groups={groups}
          names={names}
        />
      </section>
      <section className="k-card k-card--feed">
        <div className="k-card__head k-card__head--pad">
          <div>
            <h2>What it matches</h2>
            <p>
              {matches === null
                ? "This could not be checked. The rule may be turned off."
                : matches.total === 0
                  ? "Nothing you have so far."
                  : `${matches.total} existing ${matches.total === 1 ? "transaction" : "transactions"}${matches.total > matches.items.length ? `, the newest ${matches.items.length} shown` : ""}`}
            </p>
          </div>
          {matches && matches.total > 0 ? (
            <ApplyRule id={id} count={matches.total} />
          ) : null}
        </div>
        {matches && matches.items.length > 0 ? (
          <FeedList items={matches.items} today={today} />
        ) : null}
      </section>
    </div>
  );
}
