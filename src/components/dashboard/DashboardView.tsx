"use client";

import type { ReactNode } from "react";
import {
  Activity,
  Building2,
  Clock,
  Coffee,
  PlugZap,
  ScanLine,
  Unplug,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/status/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { summarizeShift } from "@/lib/attendance";
import { computeKpis, formatDuration, formatHours } from "@/lib/dashboard";
import { dayKey } from "@/lib/time-zone";
import { ATTENDANCE_ACTION_LABEL, ATTENDANCE_STATE, allowedAttendanceActions } from "@/lib/status";
import { useStore } from "@/lib/store";
import { ActivityFeed, ConnectionAlerts } from "./Feeds";
import { KpiCard } from "./KpiCard";
import { SessionSummary } from "./SessionSummary";
import { ScannerStatusTable, TechnologistAvailabilityTable } from "./StatusTables";

function Panel({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-sm font-semibold">{title}</CardTitle>
        {description ? <CardDescription className="text-xs">{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="px-0">{children}</CardContent>
    </Card>
  );
}

/** Technologist landing: attendance first (login ≠ clock-in, §10). */
function MyShiftCard() {
  const { attendance, attendanceSince, performAttendance, now } = useStore();
  const meta = ATTENDANCE_STATE[attendance];
  const actions = allowedAttendanceActions(attendance).filter((a) => a !== "clock_out");

  return (
    <div className="glass flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5">
      <div className="flex items-center gap-4">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/12 text-primary">
          <Clock className="size-6" />
        </span>
        <div>
          <div className="flex items-center gap-2">
            <p className="text-base font-semibold">My shift</p>
            <StatusBadge meta={meta} />
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {attendance === "clocked_out"
              ? "You're signed in but not clocked in."
              : `${meta.label} for ${formatDuration(now - Date.parse(attendanceSince ?? new Date(now).toISOString()))}`}
          </p>
        </div>
      </div>
      <div className="flex gap-2">
        {actions.map((a, i) => (
          <Button
            key={a}
            size="lg"
            variant={i === 0 ? "default" : "outline"}
            className="rounded-xl px-4"
            onClick={() => {
              const result = performAttendance(a);
              if (result.ok) toast.success(`${ATTENDANCE_ACTION_LABEL[a]} recorded`);
              else toast.error(result.error);
            }}
          >
            {ATTENDANCE_ACTION_LABEL[a]}
          </Button>
        ))}
      </div>
    </div>
  );
}

export function DashboardView() {
  const { data, facilities, selectedFacilityId, user, now, attendanceData } = useStore();
  if (!user) return null;

  const scopeCount = facilities.some((f) => f.id === selectedFacilityId) ? 1 : facilities.length;
  // Paid working time today from shift records, per the break policy (§10).
  const today = dayKey(now, user.timeZone);
  const workingMs = data.shifts
    .filter((s) => dayKey(s.clockInAt, user.timeZone) === today)
    .reduce((sum, s) => sum + summarizeShift(s, attendanceData, now).totals.workingMs, 0);
  const k = { ...computeKpis({ facilityCount: scopeCount, ...data }, now), workingHoursToday: Math.round((workingMs / 3_600_000) * 10) / 10 };
  const isTech = user.role === "technologist";
  const todayLabel = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: user.timeZone,
  }).format(now);

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-5">
      <PageHeader
        title={isTech ? `Good to see you, ${user.name.split(" ")[0]}` : "Operations Dashboard"}
        description={todayLabel}
      />

      {isTech ? <MyShiftCard /> : null}

      <section aria-label="Key metrics" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiCard label="Total Facilities" value={k.totalFacilities} icon={Building2} href="/facilities" />
        <KpiCard label="Total Scanners" value={k.totalScanners} icon={ScanLine} href="/scanners" />
        <KpiCard label="Online KVM Connections" value={k.kvmOnline} icon={PlugZap} tone="success" href="/kvm" />
        <KpiCard
          label="Offline KVM Connections"
          value={k.kvmOffline}
          icon={Unplug}
          tone={k.kvmOffline ? "danger" : "neutral"}
          href="/kvm"
        />
        <KpiCard label="Active Scanning Sessions" value={k.activeSessions} icon={Activity} tone="info" href="/sessions" />
        <KpiCard label="Technologists Online" value={k.techsOnline} icon={Users} tone="success" href="/technologists" />
        <KpiCard label="Technologists on Break" value={k.techsOnBreak} icon={Coffee} tone="warning" href="/technologists" />
        <KpiCard
          label="Total Working Hours Today"
          value={formatHours(k.workingHoursToday)}
          icon={Clock}
          href={user.role === "facility_user" ? undefined : "/time-tracking"}
        />
      </section>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="Live scanner status" description="Updates in real time" className="xl:col-span-2">
          <ScannerStatusTable />
        </Panel>
        <Panel title="Connection alerts" description="KVM endpoint health">
          <ConnectionAlerts />
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="Technologist availability" className="xl:col-span-2">
          <TechnologistAvailabilityTable />
        </Panel>
        <Panel title="Recent activity">
          <ActivityFeed />
        </Panel>
      </div>

      <Panel title="Daily scanning session summary" description="Sessions started per hour, last 10 hours">
        <SessionSummary />
      </Panel>
    </div>
  );
}
