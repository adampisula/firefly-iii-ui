import { useState } from "react";
import {
  asMonth,
  monthsEnding,
  resolvePeriod,
  shiftPeriod,
  type Period,
} from "../../../src/lib/period.ts";
import { today } from "../lib/today";
import { useColors } from "../theme";
import { Icon } from "./icon";
import { Press, T } from "./kit";
import { Picker } from "./sheet";

/** The month a tab looks at, or everything where that makes sense. */
export function MonthButton({
  period,
  onChange,
  everything,
  ahead = 1,
}: {
  period: Period;
  onChange: (period: Period) => void;
  everything?: boolean;
  /** How many coming months to offer. */
  ahead?: number;
}) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const now = today();
  const here = resolvePeriod(undefined, now);
  const last = shiftPeriod(here, ahead, now) ?? here;
  const options = monthsEnding(asMonth(last, now), 36 + ahead, now)
    .reverse()
    .map((month) => ({ value: month.key, label: month.label }));
  const label =
    period.kind === "month" && period.key.slice(0, 4) === now.slice(0, 4)
      ? period.label.split(" ")[0]
      : period.label;
  return (
    <>
      <Press
        onPress={() => setOpen(true)}
        accessibilityLabel={`${period.label}. Change month`}
        style={{
          minHeight: 44,
          paddingHorizontal: 14,
          borderRadius: 99,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          backgroundColor: c.card,
        }}
      >
        <T size={15} weight="600" maxFontSizeMultiplier={1.3}>
          {label}
        </T>
        <Icon name="down" size={16} color={c.ink} />
      </Press>
      <Picker
        open={open}
        onClose={() => setOpen(false)}
        title="Month"
        value={period.key}
        options={
          everything
            ? [{ value: "all", label: "All time" }, ...options]
            : options
        }
        onPick={(key) => onChange(resolvePeriod(key, now))}
      />
    </>
  );
}
