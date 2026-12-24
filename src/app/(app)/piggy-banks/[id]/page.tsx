import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TrendChart } from "@/components/kit/charts";
import { CardHead, Meter, PageHead } from "@/components/kit/page";
import { SheetButton } from "@/components/kit/sheet-button";
import { MoneyDisplay } from "@/components/kit/money";
import { listObjectGroups } from "@/features/classification/service";
import {
  DeleteGoal,
  GoalForm,
  MoveMoneyForm,
} from "@/features/piggy-banks/goal-form";
import { getPiggyBank, getPiggyEvents } from "@/features/piggy-banks/service";
import { addAmounts } from "@/lib/finance/decimal";
import { openPage, settle } from "@/lib/page-context";
import { friendlyDay, longDay } from "@/lib/period";

export const metadata: Metadata = { title: "Savings goal" };

export default async function GoalPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const { client, today } = await openPage();
  const [goal, events, groups] = await Promise.all([
    getPiggyBank(client, id),
    settle(getPiggyEvents(client, id), []),
    settle(listObjectGroups(client), []),
  ]);
  if (!goal) notFound();
  const target = Number(goal.targetAmount);
  const ratio = target > 0 ? Number(goal.currentAmount) / target : null;
  const money = (amount: string, signed = false) => (
    <MoneyDisplay
      amount={amount}
      currency={goal.currencyCode}
      decimalPlaces={goal.decimalPlaces}
      signed={signed}
    />
  );
  // Savings per day, oldest first, ending with today's amount.
  const byDay = new Map<string, string>();
  let total = "0";
  for (const event of [...events].reverse()) {
    total = addAmounts([total, event.amount], goal.decimalPlaces);
    if (event.date) byDay.set(event.date.slice(0, 10), total);
  }
  if (byDay.size > 0) byDay.set(today, goal.currentAmount);
  const points = [...byDay].map(([date, value]) => ({ date, value }));

  return (
    <div className="k-page">
      <PageHead
        title={goal.name}
        lede={goal.targetDate ? `By ${longDay(goal.targetDate)}` : undefined}
        back={{ href: "/piggy-banks", label: "Savings goals" }}
      >
        <SheetButton
          label="Add money"
          title={`Add to ${goal.name}`}
          className="k-btn k-btn--primary"
        >
          <MoveMoneyForm goal={goal} />
        </SheetButton>
        {Number(goal.currentAmount) > 0 ? (
          <SheetButton
            label="Take out"
            title={`Take out of ${goal.name}`}
            icon="minus"
          >
            <MoveMoneyForm goal={goal} out />
          </SheetButton>
        ) : null}
        <SheetButton label="Edit" title="Edit goal" icon="edit">
          <GoalForm
            goal={goal}
            accounts={[]}
            groups={groups.map((group) => group.title)}
            today={today}
          />
        </SheetButton>
        <DeleteGoal id={id} name={goal.name} />
      </PageHead>

      <div className="k-grid k-grid--2">
        <section className="k-card k-form">
          <div className="k-figure">
            <span>Saved</span>
            <strong className="k-hero k-num">
              {money(goal.currentAmount)}
            </strong>
            {ratio === null ? null : (
              <small>
                {ratio >= 1 ? (
                  "Goal reached"
                ) : (
                  <>
                    {money(goal.leftToSave ?? "0")} to go of{" "}
                    {money(goal.targetAmount)}
                  </>
                )}
              </small>
            )}
          </div>
          {ratio === null ? null : (
            <Meter ratio={ratio} label={`${goal.name} saved`} />
          )}
          {points.length > 2 ? (
            <TrendChart
              points={points}
              currency={goal.currencyCode}
              decimalPlaces={goal.decimalPlaces}
              label="Saved over time"
              height={170}
            />
          ) : null}
          <dl className="k-facts">
            {Number(goal.savePerMonth) > 0 && (ratio ?? 1) < 1 ? (
              <div>
                <dt>To make it in time</dt>
                <dd>{money(goal.savePerMonth ?? "0")} a month</dd>
              </div>
            ) : null}
            {goal.accounts.map((account) => (
              <div key={account.accountId}>
                <dt>
                  In{" "}
                  <Link href={`/accounts/${account.accountId}`}>
                    {account.name}
                  </Link>
                </dt>
                <dd className="k-num">{money(account.currentAmount || "0")}</dd>
              </div>
            ))}
            {goal.objectGroupTitle ? (
              <div>
                <dt>Group</dt>
                <dd>{goal.objectGroupTitle}</dd>
              </div>
            ) : null}
          </dl>
          {goal.notes ? <p className="k-pre">{goal.notes}</p> : null}
        </section>
        <section className="k-card">
          <CardHead title="History" />
          {events.length === 0 ? (
            <p className="k-hint">No money was added or taken out yet.</p>
          ) : (
            <ul className="k-list k-lines">
              {events.slice(0, 30).map((event) => (
                <li key={event.id}>
                  <span>
                    {event.date ? friendlyDay(event.date, today) : "No date"}
                  </span>
                  <strong
                    className={
                      event.amount.startsWith("-") ? "k-num" : "k-num k-pos"
                    }
                  >
                    {money(event.amount, true)}
                  </strong>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
