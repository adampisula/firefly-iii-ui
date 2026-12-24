import type { Metadata } from "next";
import { PageHead } from "@/components/kit/page";
import { ruleNames } from "@/features/rules/names";
import { RuleEditor } from "@/features/rules/rule-editor";
import { listRuleGroups, type RuleDraft } from "@/features/rules/service";
import { one, openPage, type SearchParams } from "@/lib/page-context";

export const metadata: Metadata = { title: "Add rule" };

const line = (type: string, value: string) => ({
  type,
  value,
  active: true,
  stopProcessing: false,
});

/** `?payee=`, `?category=` and `?bill=` prefill the rule from other pages. */
export default async function NewRulePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { client } = await openPage();
  const params = await searchParams;
  const [groups, names] = await Promise.all([
    listRuleGroups(client),
    ruleNames(client),
  ]);
  const payee = one(params.payee) ?? "";
  const category = one(params.category) ?? "";
  const bill = one(params.bill) ?? "";
  const initial: RuleDraft = {
    title: payee && category ? `${payee} is ${category}` : bill,
    description: "",
    ruleGroupId: groups[0]?.id ?? "",
    trigger: "store-journal",
    strict: true,
    stopProcessing: false,
    active: true,
    triggers: [
      payee
        ? line("destination_account_is", payee)
        : line("description_contains", bill),
    ],
    actions: [
      bill ? line("link_to_bill", bill) : line("set_category", category),
    ],
  };
  return (
    <div className="k-page k-narrow">
      <PageHead
        title="Add rule"
        lede="Rules sort new transactions for you."
        back={{ href: "/rules", label: "Rules" }}
      />
      <section className="k-card">
        <RuleEditor id={null} initial={initial} groups={groups} names={names} />
      </section>
    </div>
  );
}
