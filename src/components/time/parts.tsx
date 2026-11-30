"use client";

import { Clock, Coffee, LogIn, LogOut, ScanLine, Timer, Utensils, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { ADJUSTMENT_TARGET_LABEL, DEFAULT_BREAK_POLICY, type ShiftSummary, type Totals } from "@/lib/attendance";
import { formatDuration } from "@/lib/dashboard";
import { formatDayKey, formatTime } from "@/lib/time-zone";
import type { BreakPolicy, TimeAdjustment } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Human summary of the configured break policy (Settings → Attendance). */
export function policyNote(policy: BreakPolicy = DEFAULT_BREAK_POLICY): string {
  return `Lunch ${policy.lunchPaid ? "paid" : "unpaid"} · breaks paid up to ${policy.paidBreakMinutes} min each`;
}

/** The six totals required by §10, in a fixed order. */
export function TotalsGrid({ totals, compact }: { totals: Totals; compact?: boolean }) {
  const items: { label: string; value: number; icon: typeof Clock; emphasis?: boolean }[] = [
    { label: "Shift duration", value: totals.shiftMs, icon: Timer },
    { label: "Lunch", value: totals.lunchMs, icon: Utensils },
    { label: "Breaks", value: totals.breakMs, icon: Coffee },
    { label: "Working hours", value: totals.workingMs, icon: Wallet, emphasis: true },
    { label: "Scanning hours", value: totals.scanningMs, icon: ScanLine },
    { label: "Non-scanning working", value: totals.nonScanningMs, icon: Clock },
  ];
  return (
    <dl className={cn("grid grid-cols-2 gap-2.5 sm:grid-cols-3", !compact && "xl:grid-cols-6")}>
      {items.map(({ label, value, icon: Icon, emphasis }) => (
        <div
          key={label}
          className={cn(
            "rounded-xl px-3 py-2.5",
            emphasis ? "bg-primary/10 ring-1 ring-primary/20 dark:bg-primary/15" : "bg-muted/70"
          )}
        >
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Icon className="size-3.5" />
            {label}
          </dt>
          <dd className={cn("tabular mt-0.5 font-semibold", compact ? "text-base" : "text-lg")}>{formatDuration(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

interface TimelineEvent {
  key: string;
  at?: string;
  label: string;
  icon: typeof Clock;
  adjustedFrom?: string;
  pending?: TimeAdjustment;
  open?: boolean;
  missing?: boolean;
}

/** Ordered punches for a shift; adjusted times show the original. */
export function ShiftTimeline({ summary, timeZone }: { summary: ShiftSummary; timeZone: string }) {
  const { eff, breaks, pending } = summary;
  const pendingFor = (target: TimeAdjustment["target"], breakId?: string) =>
    pending.find((p) => p.target === target && p.breakId === breakId);

  const events: TimelineEvent[] = [
    {
      key: "in",
      at: eff.clockInAt,
      label: "Clocked in",
      icon: LogIn,
      adjustedFrom: eff.clockInAdjusted ? eff.shift.clockInAt : undefined,
      pending: pendingFor("clock_in"),
    },
  ];
  for (const b of breaks) {
    const name = b.brk.kind === "lunch" ? "Lunch" : "Break";
    events.push({
      key: `${b.brk.id}-s`,
      at: b.startAt,
      label: `${name} started`,
      icon: b.brk.kind === "lunch" ? Utensils : Coffee,
      adjustedFrom: b.adjusted && b.startAt !== b.brk.startAt ? b.brk.startAt : undefined,
      pending: pendingFor("break_start", b.brk.id),
    });
    events.push({
      key: `${b.brk.id}-e`,
      at: b.endAt,
      label: `${name} ended`,
      icon: b.brk.kind === "lunch" ? Utensils : Coffee,
      adjustedFrom: b.adjusted && b.endAt !== b.brk.endAt ? b.brk.endAt : undefined,
      pending: pendingFor("break_end", b.brk.id),
      open: !b.endAt,
    });
  }
  events.push({
    key: "out",
    at: eff.clockOutAt,
    label: "Clocked out",
    icon: LogOut,
    adjustedFrom: eff.clockOutAdjusted ? (eff.shift.clockOutAt ?? "missing") : undefined,
    pending: pendingFor("clock_out"),
    open: summary.open,
    missing: summary.missingClockOut,
  });

  return (
    <ol className="relative flex flex-col">
      {events.map((e, i) => (
        <li key={e.key} className="relative flex gap-3 pb-3 last:pb-0">
          {i < events.length - 1 ? (
            <span aria-hidden className="absolute top-7 bottom-0 left-[13px] w-px bg-border" />
          ) : null}
          <span
            className={cn(
              "z-[1] flex size-7 shrink-0 items-center justify-center rounded-lg",
              e.missing ? "bg-status-danger/12 text-status-danger" : e.open ? "bg-status-info/12 text-status-info" : "bg-muted text-muted-foreground"
            )}
          >
            <e.icon className="size-3.5" />
          </span>
          <div className="min-w-0 flex-1 pt-0.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="text-sm">{e.label}</span>
              <span className="tabular text-sm font-medium">
                {e.at ? (
                  formatTime(e.at, timeZone)
                ) : e.missing ? (
                  <span className="text-status-danger">Missing</span>
                ) : e.open ? (
                  <span className="text-status-info">{e.key === "out" ? "On the clock" : "In progress"}</span>
                ) : (
                  "—"
                )}
              </span>
            </div>
            {e.adjustedFrom ? (
              <p className="text-xs text-muted-foreground">
                Adjusted · originally{" "}
                <span className="line-through">{e.adjustedFrom === "missing" ? "not recorded" : formatTime(e.adjustedFrom, timeZone)}</span>
              </p>
            ) : null}
            {e.pending ? (
              <p className="text-xs font-medium text-status-warning">
                Correction pending → {formatTime(e.pending.proposedAt, timeZone)}
              </p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** "Clock out · Nov 29: not recorded → 4:30 PM" */
export function AdjustmentChange({
  adj,
  timeZone,
  dayKeyOf,
}: {
  adj: TimeAdjustment;
  timeZone: string;
  dayKeyOf: (iso: string) => string;
}) {
  const delta = adj.originalAt ? Date.parse(adj.proposedAt) - Date.parse(adj.originalAt) : null;
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl bg-muted/70 p-3">
      <Side label="Recorded" value={adj.originalAt ? formatTime(adj.originalAt, timeZone) : "Not recorded"} muted />
      <span aria-hidden className="text-muted-foreground">→</span>
      <Side
        label="Proposed"
        value={formatTime(adj.proposedAt, timeZone)}
        hint={delta !== null ? `${delta > 0 ? "+" : "−"}${formatDuration(Math.abs(delta))}` : undefined}
      />
      <p className="col-span-3 text-xs text-muted-foreground">
        {ADJUSTMENT_TARGET_LABEL[adj.target]} · {formatDayKey(dayKeyOf(adj.originalAt ?? adj.proposedAt))}
      </p>
    </div>
  );
}

function Side({ label, value, hint, muted }: { label: string; value: ReactNode; hint?: string; muted?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className={cn("tabular text-base font-semibold", muted && "text-muted-foreground")}>
        {value}
        {hint ? <span className="ml-1.5 text-xs font-medium text-status-info">{hint}</span> : null}
      </p>
    </div>
  );
}
