"use client";

import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// Plain HTML/CSS charts following the dataviz mark specs: bars ≤ 24px with a
// 4px rounded data-end (square at the baseline), 2px surface gaps between
// stacked segments, hairline solid gridlines, a legend for ≥ 2 series, sparse
// value labels at the bar tip, and a hover/focus tooltip per mark. Every chart
// is paired with a data table on the page (the accessible "table view").

export interface Series {
  key: string;
  label: string;
  /** CSS color, e.g. var(--viz-scan). */
  color: string;
  icon?: ReactNode;
}

interface Tip {
  x: number;
  y: number;
  content: ReactNode;
}

function useTip() {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const show = (el: HTMLElement, content: ReactNode) => {
    const b = box.current?.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (!b) return;
    setTip({ x: r.left - b.left + r.width / 2, y: r.top - b.top, content });
  };
  const bind = (content: ReactNode) => ({
    tabIndex: 0,
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => show(e.currentTarget, content),
    onFocus: (e: React.FocusEvent<HTMLElement>) => show(e.currentTarget, content),
    onMouseLeave: () => setTip(null),
    onBlur: () => setTip(null),
  });
  const layer = tip ? (
    <div
      role="tooltip"
      className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-[calc(100%+8px)] rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap text-popover-foreground shadow-lg backdrop-blur-md"
      style={{ left: tip.x, top: tip.y }}
    >
      {tip.content}
    </div>
  ) : null;
  return { box, bind, layer };
}

export function Legend({ series }: { series: Series[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Legend">
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />
          {s.icon}
          {s.label}
        </li>
      ))}
    </ul>
  );
}

function TipRows({ title, rows }: { title: string; rows: { label: string; value: string; color?: string }[] }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="font-semibold">{title}</span>
      {rows.map((r) => (
        <span key={r.label} className="flex items-center gap-1.5">
          {r.color ? <span className="size-2 rounded-sm" style={{ background: r.color }} /> : null}
          <span className="text-muted-foreground">{r.label}</span>
          <span className="tabular ml-auto pl-3 font-medium">{r.value}</span>
        </span>
      ))}
    </div>
  );
}

/** Horizontal bars, optionally stacked. One row per category. */
export function HBarChart({
  rows,
  series,
  max,
  format,
  ticks,
  tipTitle,
  label,
}: {
  rows: { key: string; label: string; sub?: string; values: Record<string, number>; tipLabel?: string }[];
  series: Series[];
  max: number;
  format: (v: number) => string;
  ticks: number[];
  tipTitle?: (rowLabel: string) => string;
  label: string;
}) {
  const { box, bind, layer } = useTip();
  const safeMax = Math.max(max, 1e-9);
  return (
    <div ref={box} className="relative flex flex-col gap-3" role="figure" aria-label={label}>
      <Legend series={series} />
      <div className="relative">
        {/* Gridlines behind the plot area (label column = 9rem, value column = 4rem). */}
        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-16 left-36">
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute inset-y-0 w-px"
              style={{ left: `${(t / safeMax) * 100}%`, background: "var(--viz-grid)" }}
            />
          ))}
        </div>
        <ul className="relative flex flex-col gap-1.5">
          {rows.map((r) => {
            const total = series.reduce((n, s) => n + (r.values[s.key] ?? 0), 0);
            const segs = series.filter((s) => (r.values[s.key] ?? 0) > 0);
            return (
              <li key={r.key} className="grid grid-cols-[9rem_1fr_4rem] items-center gap-0">
                <span className="truncate pr-3 text-right text-xs" title={r.label}>
                  {r.label}
                  {r.sub ? <span className="block text-[10px] text-muted-foreground">{r.sub}</span> : null}
                </span>
                <div
                  className="flex h-4 items-stretch gap-[2px] rounded-r outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  style={{ width: `${(total / safeMax) * 100}%` }}
                  aria-label={`${r.label}: ${series.map((s) => `${s.label} ${format(r.values[s.key] ?? 0)}`).join(", ")}`}
                  {...bind(
                    <TipRows
                      title={tipTitle ? tipTitle(r.label) : r.label}
                      rows={[
                        ...series.map((s) => ({ label: s.label, value: format(r.values[s.key] ?? 0), color: s.color })),
                        ...(series.length > 1 ? [{ label: "Total", value: format(total) }] : []),
                      ]}
                    />
                  )}
                >
                  {segs.map((s, i) => (
                    <span
                      key={s.key}
                      className={cn("min-w-[2px]", i === segs.length - 1 && "rounded-r")}
                      style={{ flexGrow: r.values[s.key], flexBasis: 0, background: s.color }}
                    />
                  ))}
                </div>
                <span className="tabular pl-2 text-xs font-medium">{format(total)}</span>
              </li>
            );
          })}
        </ul>
        <div aria-hidden className="relative mt-1 ml-36 mr-16 h-4 text-[10px] text-muted-foreground">
          {ticks.map((t) => (
            <span key={t} className="tabular absolute -translate-x-1/2" style={{ left: `${(t / safeMax) * 100}%` }}>
              {format(t)}
            </span>
          ))}
        </div>
      </div>
      {layer}
    </div>
  );
}

/** Vertical stacked columns, one per day. */
export function ColumnChart({
  columns,
  series,
  max,
  label,
}: {
  columns: { key: string; label: string; values: Record<string, number> }[];
  series: Series[];
  max: number;
  label: string;
}) {
  const { box, bind, layer } = useTip();
  // Clean ticks: an even top so the midpoint is a whole number (0 / 20 / 40).
  const unit = max > 20 ? 10 : max > 4 ? 2 : 1;
  const top = Math.max(2, Math.ceil(max / (unit * 2)) * unit * 2);
  const ticks = [0, top / 2, top];
  return (
    <div ref={box} className="relative flex flex-col gap-3" role="figure" aria-label={label}>
      <Legend series={series} />
      <div className="grid grid-cols-[2rem_1fr] gap-2">
        <div className="relative h-44 text-[10px] text-muted-foreground" aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="tabular absolute right-0 translate-y-1/2" style={{ bottom: `${(t / top) * 100}%` }}>
              {t}
            </span>
          ))}
        </div>
        <div className="relative h-44">
          {ticks.map((t) => (
            <span
              key={t}
              aria-hidden
              className="absolute inset-x-0 h-px"
              style={{ bottom: `${(t / top) * 100}%`, background: "var(--viz-grid)" }}
            />
          ))}
          <div className="relative flex h-full items-end justify-around gap-2">
            {columns.map((c) => {
              const total = series.reduce((n, s) => n + (c.values[s.key] ?? 0), 0);
              const segs = series.filter((s) => (c.values[s.key] ?? 0) > 0);
              return (
                <div key={c.key} className="flex h-full w-full max-w-6 flex-col items-center justify-end">
                  {total > 0 ? <span className="tabular mb-1 text-[10px] font-medium">{total}</span> : null}
                  <div
                    className="flex w-full flex-col-reverse gap-[2px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    style={{ height: `${(total / top) * 100}%` }}
                    aria-label={`${c.label}: ${series.map((s) => `${s.label} ${c.values[s.key] ?? 0}`).join(", ")}`}
                    {...bind(
                      <TipRows
                        title={c.label}
                        rows={series.map((s) => ({ label: s.label, value: String(c.values[s.key] ?? 0), color: s.color }))}
                      />
                    )}
                  >
                    {segs.map((s, i) => (
                      <span
                        key={s.key}
                        className={cn("min-h-[2px] w-full", i === segs.length - 1 && "rounded-t")}
                        style={{ flexGrow: c.values[s.key], flexBasis: 0, background: s.color }}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="ml-10 flex justify-around gap-2 text-[10px] text-muted-foreground" aria-hidden>
        {columns.map((c) => (
          <span key={c.key} className="w-full max-w-16 text-center">
            {c.label}
          </span>
        ))}
      </div>
      {layer}
    </div>
  );
}
