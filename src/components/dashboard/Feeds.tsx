"use client";

import { Activity, Clock, PlugZap, ShieldCheck, TriangleAlert, Wrench } from "lucide-react";
import { RelativeTime } from "@/components/layout/RelativeTime";
import { StatusDot } from "@/components/status/StatusBadge";
import { useStore } from "@/lib/store";
import type { ActivityKind } from "@/lib/types";
import { cn } from "@/lib/utils";

const KIND_ICON: Record<ActivityKind, typeof Activity> = {
  session: Activity,
  attendance: Clock,
  connection: PlugZap,
  admin: Wrench,
};

export function ActivityFeed() {
  const { data, facilities, now } = useStore();
  if (data.activity.length === 0) {
    return <p className="px-(--card-spacing) py-8 text-center text-sm text-muted-foreground">No recent activity</p>;
  }
  return (
    <ol className="flex max-h-96 flex-col overflow-y-auto px-(--card-spacing)" aria-live="polite">
      {data.activity.slice(0, 12).map((a, i) => {
        const Icon = KIND_ICON[a.kind];
        return (
          <li key={a.id} className={cn("flex gap-3 py-2.5", i === 0 && "animate-in fade-in-0 duration-500")}>
            <span className="relative flex flex-col items-center">
              <span className="flex size-7 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <Icon className="size-3.5" />
              </span>
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-snug">{a.message}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {facilities.find((f) => f.id === a.facilityId)?.name ?? "System"} ·{" "}
                <RelativeTime iso={a.at} now={now} />
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function ConnectionAlerts() {
  const { data, facilities, now } = useStore();
  if (data.alerts.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 px-(--card-spacing) py-8 text-center">
        <ShieldCheck className="size-6 text-status-success" />
        <p className="text-sm text-muted-foreground">All connections healthy</p>
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-2 px-(--card-spacing)">
      {data.alerts.slice(0, 4).map((a) => {
        const scanner = data.scanners.find((s) => s.id === a.scannerId);
        const tone = a.severity === "critical" ? "danger" : a.severity === "warning" ? "warning" : "neutral";
        return (
          <li
            key={a.id}
            className={cn(
              "flex gap-3 rounded-xl border p-3",
              tone === "danger" && "border-status-danger/25 bg-status-danger/8",
              tone === "warning" && "border-status-warning/25 bg-status-warning/8",
              tone === "neutral" && "border-border bg-muted/60"
            )}
          >
            {tone === "neutral" ? (
              <StatusDot tone="neutral" className="mt-1.5" />
            ) : (
              <TriangleAlert className={cn("mt-0.5 size-4 shrink-0", tone === "danger" ? "text-status-danger" : "text-status-warning")} />
            )}
            <div className="min-w-0">
              <p className="text-sm font-medium">{scanner?.name ?? "Scanner"}</p>
              <p className="text-xs text-muted-foreground">{a.message}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {facilities.find((f) => f.id === a.facilityId)?.name} · <RelativeTime iso={a.at} now={now} />
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
