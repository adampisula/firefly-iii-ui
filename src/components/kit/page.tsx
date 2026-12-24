import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

export function PageHead({
  title,
  lede,
  back,
  children,
}: {
  title: string;
  lede?: ReactNode;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <header className="k-head">
      <div>
        {back ? (
          <Link className="k-back" href={back.href}>
            <Icon name="chevL" size={16} />
            {back.label}
          </Link>
        ) : null}
        <h1>{title}</h1>
        {lede ? <p>{lede}</p> : null}
      </div>
      {children ? <div className="k-head__actions">{children}</div> : null}
    </header>
  );
}

export function CardHead({
  title,
  note,
  children,
}: {
  title: string;
  note?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="k-card__head">
      <div>
        <h2>{title}</h2>
        {note ? <p>{note}</p> : null}
      </div>
      {children}
    </div>
  );
}

export function Empty({
  icon = "info",
  title,
  children,
  action,
}: {
  icon?: string;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="k-empty">
      <span className="k-ico" aria-hidden="true">
        <Icon name={icon} />
      </span>
      <strong>{title}</strong>
      {children ? <p>{children}</p> : null}
      {action}
    </div>
  );
}

export function Notice({
  tone,
  icon,
  children,
  action,
}: {
  tone?: "warn" | "bad";
  icon?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div
      className="k-notice"
      data-tone={tone}
      role={tone === "bad" ? "alert" : undefined}
    >
      <Icon
        name={icon ?? (tone ? "alert" : "info")}
        size={18}
        style={{ color: tone ? `var(--${tone})` : "var(--accent)" }}
      />
      <div>{children}</div>
      {action}
    </div>
  );
}

export type Tone = "warn" | "bad" | undefined;

export function Meter({
  ratio,
  label,
  tone,
  marker,
}: {
  /** 0–1; values above 1 fill the bar. */
  ratio: number;
  label: string;
  tone?: Tone;
  /** Where spending "should" be by now, 0–1. */
  marker?: number | null;
}) {
  const percent = Math.max(0, Math.min(100, ratio * 100));
  return (
    <div
      className="k-meter"
      data-tone={tone}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      aria-valuetext={`${Math.round(ratio * 100)}%`}
    >
      <i style={{ width: `${percent}%` }} />
      {typeof marker === "number" ? (
        <b style={{ left: `calc(${marker * 100}% - 1px)` }} />
      ) : null}
    </div>
  );
}

const CATEGORY_ICONS: readonly [RegExp, string][] = [
  [/grocer|supermarket|food shop/i, "bag"],
  [/eat|restaurant|dining|coffee|caf|drink|bar|lunch|takeaway/i, "cup"],
  [/transport|car|fuel|train|bus|transit|parking|commut/i, "truck"],
  [/hous|rent|mortgage|home|furnitur/i, "home"],
  [/utilit|electric|energy|water|gas/i, "drop"],
  [/internet|phone|mobile/i, "phone"],
  [/health|medic|pharma|doctor|insur/i, "heart"],
  [/gym|sport|fitness/i, "dumbbell"],
  [/gift|donat|charit/i, "gift"],
  [/travel|holiday|vacation|flight|hotel/i, "plane"],
  [/entertain|\bfun\b|music|stream|film|game|hobb/i, "ticket"],
  [/book|educat|school|course/i, "book"],
  [/shop|cloth/i, "tag"],
  [/salar|wage|income|freelance|work|bonus/i, "case"],
  [/transfer|saving/i, "swap"],
  [/tax|bank|fee/i, "building"],
];

export function categoryIcon(
  name: string | null | undefined,
  fallback = "tag",
): string {
  if (!name) return fallback;
  return (
    CATEGORY_ICONS.find(([pattern]) => pattern.test(name))?.[1] ?? fallback
  );
}
