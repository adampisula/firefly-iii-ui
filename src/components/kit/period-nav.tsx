"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { resolvePeriod, shiftPeriod, shortMonth } from "@/lib/period";

export function PeriodNav({
  period: periodKey,
  today,
  monthsOnly = false,
}: {
  period: string;
  today: string;
  monthsOnly?: boolean;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const period = resolvePeriod(periodKey, today);
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(Number(period.start.slice(0, 4)));
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const href = (key: string) => {
    const next = new URLSearchParams(params.toString());
    next.delete("page");
    if (key === today.slice(0, 7)) next.delete("period");
    else next.set("period", key);
    const query = next.toString();
    return query ? `${pathname}?${query}` : pathname;
  };
  const previous = shiftPeriod(period, -1, today);
  const following = shiftPeriod(period, 1, today);

  return (
    <div className="k-period" ref={root} role="group" aria-label="Period">
      {previous ? (
        <Link
          href={href(previous.key)}
          aria-label={`Previous: ${previous.label}`}
          scroll={false}
        >
          <Icon name="chevL" size={18} />
        </Link>
      ) : null}
      <button
        ref={trigger}
        className="k-period__label"
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          setYear(
            Number(
              period.current ? today.slice(0, 4) : period.start.slice(0, 4),
            ),
          );
          setOpen((value) => !value);
        }}
      >
        {period.label}
        <Icon name="down" size={15} />
      </button>
      {following ? (
        <Link
          href={href(following.key)}
          aria-label={`Next: ${following.label}`}
          scroll={false}
        >
          <Icon name="chevR" size={18} />
        </Link>
      ) : null}
      {open ? (
        <div className="k-pop" role="dialog" aria-label="Choose a period">
          <div
            className="k-card__head"
            style={{ margin: 0, alignItems: "center" }}
          >
            <button
              className="k-btn k-btn--ghost k-btn--sm k-btn--icon"
              type="button"
              aria-label="Earlier year"
              onClick={() => setYear(year - 1)}
            >
              <Icon name="chevL" size={16} />
            </button>
            <strong>{year}</strong>
            <button
              className="k-btn k-btn--ghost k-btn--sm k-btn--icon"
              type="button"
              aria-label="Later year"
              onClick={() => setYear(year + 1)}
            >
              <Icon name="chevR" size={16} />
            </button>
          </div>
          <div className="k-months">
            {Array.from({ length: 12 }, (_, index) => {
              const key = `${year}-${String(index + 1).padStart(2, "0")}`;
              return (
                <Link
                  key={key}
                  href={href(key)}
                  scroll={false}
                  aria-current={key === period.key || undefined}
                  onClick={() => setOpen(false)}
                >
                  {shortMonth(`${key}-01`)}
                </Link>
              );
            })}
          </div>
          {monthsOnly
            ? null
            : [
                [String(year), `All of ${year}`],
                ["30d", "Last 30 days"],
                ["all", "All time"],
              ].map(([key, label]) => (
                <Link
                  className="k-pop__link"
                  key={key}
                  href={href(key)}
                  scroll={false}
                  aria-current={key === period.key || undefined}
                  onClick={() => setOpen(false)}
                >
                  {label}
                </Link>
              ))}
          {period.key !== today.slice(0, 7) ? (
            <Link
              className="k-pop__link"
              href={href(today.slice(0, 7))}
              scroll={false}
              onClick={() => setOpen(false)}
            >
              Back to this month
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
