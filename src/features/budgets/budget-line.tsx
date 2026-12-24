import Link from "next/link";
import { Meter } from "@/components/kit/page";
import { MoneyDisplay } from "@/components/kit/money";
import { absolute } from "@/lib/finance/decimal";
import { budgetTone, type BudgetLine } from "./month";

/** Compact budget row for the overview. The budgets page has the full one. */
export function BudgetMeter({
  line,
  pace,
  href,
}: {
  line: BudgetLine;
  pace: number | null;
  href: string;
}) {
  const tone = budgetTone(line.ratio, pace);
  const over = line.left?.startsWith("-");
  return (
    <Link className="k-meter-row" href={href}>
      <span className="k-meter-row__top">
        <span>{line.budget.name}</span>
        <span className={tone === "bad" ? "k-num k-neg" : "k-num k-muted"}>
          {line.left === null ? (
            "No limit"
          ) : (
            <>
              <MoneyDisplay
                amount={absolute(line.left)}
                currency={line.currencyCode}
                decimalPlaces={line.decimalPlaces}
              />{" "}
              {over ? "over" : "left"}
            </>
          )}
        </span>
      </span>
      <Meter
        ratio={line.ratio ?? 0}
        label={`${line.budget.name} budget used`}
        tone={tone}
        marker={pace}
      />
    </Link>
  );
}
