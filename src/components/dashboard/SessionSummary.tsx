"use client";

import { useMemo } from "react";
import { formatDuration, sessionsByHour } from "@/lib/dashboard";
import { useStore } from "@/lib/store";
import { dayKey } from "@/lib/time-zone";
import { cn } from "@/lib/utils";

const SERIES = [
  { key: "completed", label: "Completed", bar: "bg-status-success" },
  { key: "active", label: "Active", bar: "bg-status-info" },
  { key: "issues", label: "Disconnected / failed", bar: "bg-status-danger" },
] as const;

/** Daily scanning session summary: totals + stacked bars per hour. */
export function SessionSummary() {
  const { data, now, user } = useStore();
  const tz = user?.timeZone ?? "UTC";
  // History spans a week; the summary is about today in the viewer's zone.
  const todays = useMemo(
    () => data.sessions.filter((s) => dayKey(s.startedAt, tz) === dayKey(now, tz) || (!s.endedAt && s.status !== "cancelled")),
    [data.sessions, tz, now]
  );
  const buckets = useMemo(() => sessionsByHour(data.sessions, now, 10), [data.sessions, now]);
  const max = Math.max(1, ...buckets.map((b) => b.completed + b.active + b.issues));

  const completed = todays.filter((s) => s.status === "completed");
  const avgMs = completed.length
    ? completed.reduce((sum, s) => sum + (Date.parse(s.endedAt ?? s.startedAt) - Date.parse(s.startedAt)), 0) /
      completed.length
    : 0;
  const issues = todays.filter((s) => ["disconnected", "failed"].includes(s.status)).length;

  const hourFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", timeZone: user?.timeZone });

  return (
    <div className="flex flex-col gap-5 px-(--card-spacing)">
      <dl className="grid grid-cols-3 gap-3">
        {[
          ["Sessions today", todays.length.toString()],
          ["Avg. duration", completed.length ? formatDuration(avgMs) : "—"],
          ["Interruptions", issues.toString()],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-muted/70 px-3 py-2.5">
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="tabular mt-0.5 text-lg font-semibold">{v}</dd>
          </div>
        ))}
      </dl>

      <div>
        <div className="flex h-36 items-end gap-1.5 sm:gap-2.5" role="img" aria-label="Sessions per hour, last 10 hours">
          {buckets.map((b) => {
            const total = b.completed + b.active + b.issues;
            return (
              <div key={b.hourStart} className="group flex h-full flex-1 flex-col justify-end" title={`${hourFmt.format(b.hourStart)}: ${total} sessions`}>
                <div
                  className="flex w-full flex-col-reverse overflow-hidden rounded-md bg-muted/50 transition-[height] duration-500"
                  style={{ height: `${Math.max(4, (total / max) * 100)}%` }}
                >
                  {SERIES.map((s) =>
                    b[s.key] ? (
                      <div key={s.key} className={cn(s.bar, "w-full opacity-85 group-hover:opacity-100")} style={{ height: `${(b[s.key] / total) * 100}%` }} />
                    ) : null
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-1.5 flex gap-1.5 sm:gap-2.5">
          {buckets.map((b, i) => (
            <span key={b.hourStart} className="tabular flex-1 text-center text-[10px] text-muted-foreground">
              {i % 2 === 1 || i === buckets.length - 1 ? hourFmt.format(b.hourStart) : ""}
            </span>
          ))}
        </div>
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className={cn("size-2 rounded-sm", s.bar)} />
            {s.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
