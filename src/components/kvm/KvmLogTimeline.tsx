import { AlertOctagon, CircleCheck, Gauge, MonitorPlay, MonitorX, PlugZap, Unplug } from "lucide-react";
import { formatDayKey, formatTime, dayKey } from "@/lib/time-zone";
import type { KvmConnectionLog, KvmLogEvent } from "@/lib/types";
import { cn } from "@/lib/utils";

const EVENT: Record<KvmLogEvent, { label: string; icon: typeof PlugZap; tone: string }> = {
  connected: { label: "Connected", icon: PlugZap, tone: "text-status-success bg-status-success/12" },
  recovered: { label: "Recovered", icon: CircleCheck, tone: "text-status-success bg-status-success/12" },
  degraded: { label: "Degraded", icon: Gauge, tone: "text-status-warning bg-status-warning/14" },
  interrupted: { label: "Interrupted", icon: Unplug, tone: "text-status-danger bg-status-danger/12" },
  error: { label: "Error", icon: AlertOctagon, tone: "text-status-danger bg-status-danger/12" },
  session_launched: { label: "Session launched", icon: MonitorPlay, tone: "text-status-info bg-status-info/12" },
  session_ended: { label: "Session ended", icon: MonitorX, tone: "text-muted-foreground bg-muted" },
};

/** Newest-first connection history (KvmConnectionLogs, §8/§12). */
export function KvmLogTimeline({
  logs,
  timeZone,
  empty = "No connection events recorded.",
  limit = 30,
  showSession,
}: {
  logs: KvmConnectionLog[];
  timeZone: string;
  empty?: string;
  limit?: number;
  showSession?: boolean;
}) {
  if (logs.length === 0) return <p className="py-4 text-center text-sm text-muted-foreground">{empty}</p>;
  const sorted = [...logs].sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
  return (
    <ol className="flex flex-col gap-3">
      {sorted.map((l) => {
        const e = EVENT[l.event];
        return (
          <li key={l.id} className="flex gap-3">
            <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg", e.tone)}>
              <e.icon className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="text-sm font-medium">{e.label}</span>
                <span className="tabular text-xs text-muted-foreground">
                  {formatDayKey(dayKey(l.at, timeZone), { month: "short", day: "numeric" })}, {formatTime(l.at, timeZone)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {l.detail}
                {showSession && l.sessionId ? <span className="font-mono"> · {l.sessionId}</span> : null}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
