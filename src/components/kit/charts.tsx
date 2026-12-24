"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useOptionalPrivacy } from "@/components/shell/privacy-context";
import { MoneyDisplay } from "@/components/kit/money";
import { shortMonth } from "@/lib/period";

/* Pixel positions only: amounts stay decimal strings everywhere else. */

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(200, entry.contentRect.width)),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

function niceTicks(min: number, max: number, count: number): number[] {
  const span = max - min || Math.abs(max) || 1;
  const rough = span / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step =
    [1, 2, 2.5, 5, 10].find((unit) => unit * power >= rough)! * power;
  const first = Math.floor(min / step) * step;
  const ticks = [];
  for (let tick = first; tick < max + step; tick += step)
    ticks.push(Number(tick.toFixed(6)));
  return ticks;
}

function compact(value: number): string {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function dayLabel(date: string): string {
  return `${Number(date.slice(8, 10))} ${shortMonth(date)}`;
}

export interface TrendPoint {
  date: string;
  value: string;
}

/** Balance over time. Arrow keys or pointer read out single days. */
export function TrendChart({
  points,
  currency,
  decimalPlaces,
  label,
  height = 210,
}: {
  points: readonly TrendPoint[];
  currency: string;
  decimalPlaces: number;
  label: string;
  height?: number;
}) {
  const { privacy } = useOptionalPrivacy();
  const [ref, width] = useWidth();
  const gradient = useId();
  const [active, setActive] = useState<number | null>(null);
  if (points.length < 2) return null;

  const values = points.map((point) => Number(point.value));
  const ticks = niceTicks(Math.min(...values), Math.max(...values), 3);
  const low = ticks[0];
  const high = ticks[ticks.length - 1];
  const left = privacy ? 4 : 44;
  const top = 10;
  const bottom = height - 24;
  const x = (index: number) =>
    left + (index / (points.length - 1)) * (width - left - 8);
  const y = (value: number) =>
    bottom - ((value - low) / (high - low || 1)) * (bottom - top);
  const line = values
    .map(
      (value, index) =>
        `${index ? "L" : "M"}${x(index).toFixed(1)} ${y(value).toFixed(1)}`,
    )
    .join("");
  const labels = Math.max(2, Math.min(6, Math.floor(width / 110)));
  const labelIndexes = [
    ...new Set(
      Array.from({ length: labels }, (_, index) =>
        Math.round((index / (labels - 1)) * (points.length - 1)),
      ),
    ),
  ];
  const long = points.length > 62;
  const point = active === null ? null : points[active];
  const first = points[0];
  const last = points[points.length - 1];

  return (
    <div className="k-chart" ref={ref}>
      <svg
        height={height}
        role="img"
        tabIndex={0}
        aria-label={
          privacy
            ? `${label}. Amounts are hidden.`
            : `${label}: from ${Number(first.value).toFixed(decimalPlaces)} ${currency} on ${dayLabel(first.date)} to ${Number(last.value).toFixed(decimalPlaces)} ${currency} on ${dayLabel(last.date)}. Use the arrow keys to read single days.`
        }
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const ratio = (event.clientX - box.left - left) / (width - left - 8);
          setActive(
            Math.max(
              0,
              Math.min(
                points.length - 1,
                Math.round(ratio * (points.length - 1)),
              ),
            ),
          );
        }}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          const step = event.key === "ArrowLeft" ? -1 : 1;
          setActive((index) =>
            Math.max(
              0,
              Math.min(points.length - 1, (index ?? points.length - 1) + step),
            ),
          );
        }}
      >
        <defs>
          <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0.2" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={left}
              x2={width - 8}
              y1={y(tick)}
              y2={y(tick)}
              stroke="var(--line)"
            />
            {privacy ? null : (
              <text x={left - 8} y={y(tick) + 4} textAnchor="end">
                {compact(tick)}
              </text>
            )}
          </g>
        ))}
        <path
          d={`${line}L${x(points.length - 1)} ${bottom}L${left} ${bottom}Z`}
          fill={`url(#${gradient})`}
        />
        <path
          d={line}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {labelIndexes.map((index, position) => (
          <text
            key={index}
            x={x(index)}
            y={height - 4}
            textAnchor={
              position === 0
                ? "start"
                : position === labelIndexes.length - 1
                  ? "end"
                  : "middle"
            }
          >
            {long
              ? `${shortMonth(points[index].date)} ${points[index].date.slice(2, 4)}`
              : dayLabel(points[index].date)}
          </text>
        ))}
        <circle
          cx={x(active ?? points.length - 1)}
          cy={y(values[active ?? points.length - 1])}
          r="4.5"
          fill="var(--accent)"
          stroke="var(--panel-opaque)"
          strokeWidth="2"
        />
        {active !== null ? (
          <line
            x1={x(active)}
            x2={x(active)}
            y1={top}
            y2={bottom}
            stroke="var(--line-2)"
          />
        ) : null}
      </svg>
      {point && active !== null ? (
        <div
          className="k-tip"
          role="status"
          style={{
            top: 0,
            left: Math.max(0, Math.min(width - 130, x(active) - 60)),
          }}
        >
          <span className="k-muted">{dayLabel(point.date)}</span>
          <strong>
            <MoneyDisplay
              amount={point.value}
              currency={currency}
              decimalPlaces={decimalPlaces}
            />
          </strong>
        </div>
      ) : null}
    </div>
  );
}

export interface FlowMonth {
  key: string;
  label: string;
  /** Left out when the chart shows one thing only. */
  income?: string;
  expense: string;
}

/**
 * Money in and out side by side, one pair per month, on one shared axis.
 * With `single`, one bar per month under that name.
 */
export function FlowChart({
  months,
  currency,
  decimalPlaces,
  selected,
  height = 220,
  single,
}: {
  months: readonly FlowMonth[];
  currency: string;
  decimalPlaces: number;
  selected?: string;
  height?: number;
  single?: string;
}) {
  const { privacy } = useOptionalPrivacy();
  const [ref, width] = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(
    1,
    ...months.flatMap((month) => [
      Number(month.income ?? 0),
      Math.abs(Number(month.expense)),
    ]),
  );
  const ticks = niceTicks(0, max, 3);
  const high = ticks[ticks.length - 1];
  const left = privacy ? 4 : 40;
  const top = 8;
  const bottom = height - 24;
  const slot = (width - left) / months.length;
  const bar = single
    ? Math.min(28, Math.max(6, slot * 0.5))
    : Math.min(16, Math.max(5, slot * 0.28));
  const y = (value: number) => bottom - (value / high) * (bottom - top);
  const shape = (start: number, value: number) => {
    const barTop = y(value);
    const radius = Math.min(4, bottom - barTop, bar / 2);
    return `M${start} ${bottom}V${barTop + radius}Q${start} ${barTop} ${start + radius} ${barTop}H${start + bar - radius}Q${start + bar} ${barTop} ${start + bar} ${barTop + radius}V${bottom}Z`;
  };
  const month = active === null ? null : months[active];
  const money = (amount: string) => (
    <MoneyDisplay
      amount={amount}
      currency={currency}
      decimalPlaces={decimalPlaces}
    />
  );

  return (
    <div>
      <div className="k-chart" ref={ref}>
        <svg height={height} aria-hidden="true">
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={left}
                x2={width}
                y1={y(tick)}
                y2={y(tick)}
                stroke="var(--line)"
              />
              {privacy ? null : (
                <text x={left - 8} y={y(tick) + 4} textAnchor="end">
                  {compact(tick)}
                </text>
              )}
            </g>
          ))}
          {months.map((item, index) => {
            const center = left + slot * (index + 0.5);
            return (
              <g
                key={item.key}
                onPointerEnter={() => setActive(index)}
                onPointerLeave={() => setActive(null)}
              >
                <rect
                  x={left + slot * index}
                  y={top}
                  width={slot}
                  height={bottom - top}
                  rx="6"
                  fill={
                    active === index || item.key === selected
                      ? "var(--hover)"
                      : "transparent"
                  }
                />
                {single ? null : (
                  <path
                    d={shape(center - bar - 1, Number(item.income ?? 0))}
                    fill="var(--accent)"
                  />
                )}
                <path
                  d={shape(
                    single ? center - bar / 2 : center + 1,
                    Math.abs(Number(item.expense)),
                  )}
                  fill={single ? "var(--accent)" : "var(--compare)"}
                />
                {slot > 30 || index % 2 === months.length % 2 ? (
                  <text
                    x={center}
                    y={height - 5}
                    textAnchor="middle"
                    style={
                      item.key === selected
                        ? { fill: "var(--ink)", fontWeight: 700 }
                        : undefined
                    }
                  >
                    {item.label.slice(0, 3)}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
        {month && active !== null ? (
          <div
            className="k-tip"
            style={{
              top: 0,
              left: Math.max(
                0,
                Math.min(width - 150, left + slot * (active + 0.5) - 70),
              ),
            }}
          >
            <span className="k-muted">{month.label}</span>
            {single ? null : <span>In {money(month.income ?? "0")}</span>}
            <span>
              {single ?? "Out"} {money(month.expense.replace("-", ""))}
            </span>
          </div>
        ) : null}
      </div>
      {single ? null : (
        <div className="k-legend" aria-hidden="true">
          <span>
            <i style={{ background: "var(--accent)" }} />
            In
          </span>
          <span>
            <i style={{ background: "var(--compare)" }} />
            Out
          </span>
        </div>
      )}
      <details className="k-details">
        <summary>Show as table</summary>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Month</th>
                {single ? null : <th scope="col">In</th>}
                <th scope="col">{single ?? "Out"}</th>
              </tr>
            </thead>
            <tbody>
              {months.map((item) => (
                <tr key={item.key}>
                  <td>{item.label}</td>
                  {single ? null : <td>{money(item.income ?? "0")}</td>}
                  <td>{money(item.expense.replace("-", ""))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
