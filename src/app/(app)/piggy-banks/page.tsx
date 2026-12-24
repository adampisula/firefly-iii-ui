import type { Metadata } from "next";
import Link from "next/link";
import {
  CardHead,
  categoryIcon,
  Empty,
  Meter,
  PageHead,
} from "@/components/kit/page";
import { SheetButton } from "@/components/kit/sheet-button";
import { Icon } from "@/components/ui/icon";
import { MoneyDisplay } from "@/components/kit/money";
import { listAccounts } from "@/features/accounts/service";
import { listObjectGroups } from "@/features/classification/service";
import { GoalForm, MoveMoneyForm } from "@/features/piggy-banks/goal-form";
import { freeAmount, listPiggyBanks } from "@/features/piggy-banks/service";
import { openPage, settle } from "@/lib/page-context";
import { longDay } from "@/lib/period";

export const metadata: Metadata = { title: "Savings goals" };

export default async function GoalsPage() {
  const { client, today } = await openPage();
  const [goals, list, groups] = await Promise.all([
    listPiggyBanks(client),
    listAccounts(client, { type: "asset", limit: 200 }),
    settle(listObjectGroups(client), []),
  ]);
  const accounts = list.accounts
    .filter((account) => account.active && account.role !== "ccAsset")
    .sort(
      (left, right) =>
        Number(right.role === "savingAsset") -
        Number(left.role === "savingAsset"),
    );
  const add = (
    <SheetButton label="Add goal">
      <GoalForm
        accounts={accounts.map(({ id, name, currencyCode }) => ({
          id,
          name,
          currencyCode,
        }))}
        groups={groups.map((group) => group.title)}
        today={today}
      />
    </SheetButton>
  );
  const holding = accounts.filter((account) =>
    goals.some((goal) =>
      goal.accounts.some((item) => item.accountId === account.id),
    ),
  );

  return (
    <div className="k-page">
      <PageHead title="Savings goals">{add}</PageHead>
      {goals.length === 0 ? (
        <section className="k-card">
          <Empty icon="target" title="Nothing to save for yet" action={add}>
            Set part of your savings aside for a holiday, a new laptop or a
            rainy day, without moving it at your bank.
          </Empty>
        </section>
      ) : (
        <ul className="k-list k-goals">
          {goals.map((goal) => {
            const target = Number(goal.targetAmount);
            const ratio =
              target > 0 ? Number(goal.currentAmount) / target : null;
            const done = ratio !== null && ratio >= 1;
            const money = (amount: string) => (
              <MoneyDisplay
                amount={amount}
                currency={goal.currencyCode}
                decimalPlaces={goal.decimalPlaces}
              />
            );
            return (
              <li className="k-card k-goal" key={goal.id}>
                <div className="k-goal__head">
                  <span
                    className="k-ico"
                    data-tone={done ? "accent" : undefined}
                    aria-hidden="true"
                  >
                    <Icon
                      name={done ? "check" : categoryIcon(goal.name, "target")}
                      size={19}
                    />
                  </span>
                  <div className="k-item__main">
                    <h2>
                      <Link href={`/piggy-banks/${goal.id}`}>{goal.name}</Link>
                    </h2>
                    <p className="k-hint">
                      {done
                        ? "Goal reached"
                        : goal.targetDate
                          ? `By ${longDay(goal.targetDate)}`
                          : "No end date"}
                    </p>
                  </div>
                </div>
                <div className="k-meter-row">
                  <span className="k-meter-row__top">
                    <span className="k-num">{money(goal.currentAmount)}</span>
                    <span className="k-num k-muted">
                      {ratio === null ? (
                        "saved"
                      ) : (
                        <>of {money(goal.targetAmount)}</>
                      )}
                    </span>
                  </span>
                  {ratio === null ? null : (
                    <Meter ratio={ratio} label={`${goal.name} saved`} />
                  )}
                </div>
                <div className="k-goal__foot">
                  <span className="k-hint">
                    {!done && Number(goal.savePerMonth) > 0 ? (
                      <>{money(goal.savePerMonth ?? "0")} a month to make it</>
                    ) : null}
                  </span>
                  <span className="k-actions">
                    {Number(goal.currentAmount) > 0 ? (
                      <SheetButton
                        label="Take out"
                        title={`Take out of ${goal.name}`}
                        icon={null}
                        className="k-btn k-btn--ghost k-btn--sm"
                      >
                        <MoveMoneyForm goal={goal} out />
                      </SheetButton>
                    ) : null}
                    {done ? null : (
                      <SheetButton
                        label="Add money"
                        title={`Add to ${goal.name}`}
                        className="k-btn k-btn--sm"
                      >
                        <MoveMoneyForm goal={goal} />
                      </SheetButton>
                    )}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {holding.length > 0 ? (
        <section className="k-card">
          <CardHead
            title="Not set aside yet"
            note="Money in these accounts that no goal has claimed"
          />
          <dl className="k-facts">
            {holding.map((account) => (
              <div key={account.id}>
                <dt>{account.name}</dt>
                <dd className="k-num">
                  <MoneyDisplay
                    amount={freeAmount(
                      account.currentBalance || "0",
                      account.id,
                      goals,
                      account.decimalPlaces,
                    )}
                    currency={account.currencyCode}
                    decimalPlaces={account.decimalPlaces}
                  />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
    </div>
  );
}
