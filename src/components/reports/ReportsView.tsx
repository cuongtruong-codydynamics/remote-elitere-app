"use client";

import { useMemo, useState, type ReactNode } from "react";
import { CheckCircle2, Download, Info, XCircle } from "lucide-react";
import { toast } from "sonner";
import { sessionColumns } from "@/components/shared/columns";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { downloadCsv, hoursOf, toCsv } from "@/lib/csv";
import { formatDuration } from "@/lib/dashboard";
import {
  attendanceReport,
  sessionsReport,
  utilizationReport,
  type AttendanceRow,
  type Range,
  type UtilizationRow,
} from "@/lib/reports";
import { SESSION_STATUS } from "@/lib/status";
import { useStore } from "@/lib/store";
import { addDays, dayKey, formatDayKey, zoneAbbr } from "@/lib/time-zone";
import { cn } from "@/lib/utils";
import { weekStart } from "@/components/time/week";
import { ColumnChart, HBarChart, type Series } from "./charts";

type Preset = "today" | "yesterday" | "7d" | "week" | "lastweek";
const PRESETS: { value: Preset; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "7d", label: "Last 7 days" },
  { value: "week", label: "This week" },
  { value: "lastweek", label: "Last week" },
];

function rangeFor(p: Preset, today: string, tz: string): Range {
  const ws = weekStart(today);
  switch (p) {
    case "today":
      return { from: today, to: today, timeZone: tz };
    case "yesterday":
      return { from: addDays(today, -1), to: addDays(today, -1), timeZone: tz };
    case "7d":
      return { from: addDays(today, -6), to: today, timeZone: tz };
    case "week":
      return { from: ws, to: today, timeZone: tz };
    case "lastweek":
      return { from: addDays(ws, -7), to: addDays(ws, -1), timeZone: tz };
  }
}

const SCAN: Series = { key: "scan", label: "Scanning", color: "var(--viz-scan)" };
const NONSCAN: Series = { key: "nonscan", label: "Non-scanning working", color: "var(--viz-nonscan)" };
const pct = (x: number) => `${Math.round(x * 100)}%`;
const h1 = (ms: number) => `${(ms / 3_600_000).toFixed(1)}h`;

export function ReportsView() {
  const { user, data, attendanceData, settings, now } = useStore();
  const [preset, setPreset] = useState<Preset>("7d");
  const [tab, setTab] = useState("attendance");
  const tz = user?.timeZone ?? "UTC";
  const today = dayKey(now, tz);
  const range = rangeFor(preset, today, tz);

  const attendance = useMemo(
    () => attendanceReport(attendanceData, data.technologists, range, now),
    // range is derived from primitives below
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [attendanceData, data.technologists, range.from, range.to, tz, now]
  );
  const utilization = useMemo(
    () => utilizationReport(data.sessions, data.scanners, data.kvmLogs, range, settings.operatingHoursPerDay, now),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.sessions, data.scanners, data.kvmLogs, range.from, range.to, tz, settings.operatingHoursPerDay, now]
  );
  const sessions = useMemo(
    () => sessionsReport(data.sessions, range, now),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.sessions, range.from, range.to, tz, now]
  );

  if (!user) return null;
  const rangeLabel =
    range.from === range.to
      ? formatDayKey(range.from, { weekday: "short", month: "short", day: "numeric" })
      : `${formatDayKey(range.from, { month: "short", day: "numeric" })} – ${formatDayKey(range.to, { month: "short", day: "numeric" })}`;
  const fileStem = `remotescan-${tab}-${range.from}_${range.to}`;
  const scope = data.facilities.length === 1 ? data.facilities[0].name : `${data.facilities.length} facilities`;

  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-4">
      <PageHeader title="Reports" description={`${scope} · ${rangeLabel} (${zoneAbbr(now, tz)})`} />

      {/* One Tabs root: list + panels. Filters sit in one row above the charts;
          facility scope comes from the top bar. */}
      <Tabs value={tab} onValueChange={setTab} className="gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="glass h-10! max-w-full justify-start overflow-x-auto rounded-xl p-1">
            <TabsTrigger value="attendance" className="rounded-lg px-3">Attendance</TabsTrigger>
            <TabsTrigger value="utilization" className="rounded-lg px-3">Utilization</TabsTrigger>
            <TabsTrigger value="sessions" className="rounded-lg px-3">Scanning sessions</TabsTrigger>
          </TabsList>
          <Select value={preset} onValueChange={(v) => setPreset(v as Preset)}>
            <SelectTrigger className="glass h-9 w-44 rounded-xl" aria-label="Period">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRESETS.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <TabsContent value="attendance" className="flex flex-col gap-4">
          <AttendanceTab rows={attendance} fileStem={fileStem} />
        </TabsContent>
        <TabsContent value="utilization" className="flex flex-col gap-4">
          <UtilizationTab rows={utilization} hours={settings.operatingHoursPerDay} fileStem={fileStem} />
        </TabsContent>
        <TabsContent value="sessions" className="flex flex-col gap-4">
          <SessionsTab summary={sessions} fileStem={fileStem} tz={tz} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Tiles({ items }: { items: { label: string; value: string; hint?: string; tone?: "warn" }[] }) {
  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Summary">
      {items.map((i) => (
        <div key={i.label} className="glass rounded-2xl p-4">
          <p className={cn("tabular text-2xl font-semibold tracking-tight", i.tone === "warn" && "text-status-warning")}>{i.value}</p>
          <p className="text-sm">{i.label}</p>
          {i.hint ? <p className="text-xs text-muted-foreground">{i.hint}</p> : null}
        </div>
      ))}
    </section>
  );
}

function ExportButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <Button variant="outline" size="sm" onClick={onClick} disabled={disabled}>
      <Download /> Export CSV
    </Button>
  );
}

function Panel({ title, description, action, children }: { title: string; description?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
        <div>
          <CardTitle className="text-sm font-semibold">{title}</CardTitle>
          {description ? <CardDescription className="text-xs">{description}</CardDescription> : null}
        </div>
        {action}
      </CardHeader>
      <CardContent className="px-0">{children}</CardContent>
    </Card>
  );
}

const Empty = ({ children }: { children: ReactNode }) => (
  <p className="px-(--card-spacing) py-10 text-center text-sm text-muted-foreground">{children}</p>
);

// ── Attendance ──────────────────────────────────────────────────────────────

function AttendanceTab({ rows, fileStem }: { rows: AttendanceRow[]; fileStem: string }) {
  const sum = (f: (r: AttendanceRow) => number) => rows.reduce((n, r) => n + f(r), 0);
  const working = sum((r) => r.totals.workingMs);
  const scanning = sum((r) => r.totals.scanningMs);
  const missing = sum((r) => r.missingClockOuts);
  const pending = sum((r) => r.pendingCorrections);
  const maxH = Math.max(1, ...rows.map((r) => r.totals.workingMs / 3_600_000));
  const step = maxH > 40 ? 10 : maxH > 16 ? 5 : 2;
  const top = Math.ceil(maxH / step) * step;

  const columns: Column<AttendanceRow>[] = [
    { key: "name", header: "Technologist", sortValue: (r) => r.tech.lastName, cell: (r) => `${r.tech.firstName} ${r.tech.lastName}` },
    { key: "days", header: "Days", sortValue: (r) => r.daysWorked, cell: (r) => <span className="tabular">{r.daysWorked}</span>, className: "text-right" },
    { key: "shift", header: "Shift", sortValue: (r) => r.totals.shiftMs, cell: (r) => <span className="tabular">{formatDuration(r.totals.shiftMs)}</span>, className: "hidden md:table-cell text-right" },
    { key: "lunch", header: "Lunch", sortValue: (r) => r.totals.lunchMs, cell: (r) => <span className="tabular">{formatDuration(r.totals.lunchMs)}</span>, className: "hidden lg:table-cell text-right" },
    { key: "breaks", header: "Breaks", sortValue: (r) => r.totals.breakMs, cell: (r) => <span className="tabular">{formatDuration(r.totals.breakMs)}</span>, className: "hidden lg:table-cell text-right" },
    { key: "working", header: "Working", sortValue: (r) => r.totals.workingMs, cell: (r) => <span className="tabular font-semibold">{formatDuration(r.totals.workingMs)}</span>, className: "text-right" },
    { key: "scanning", header: "Scanning", sortValue: (r) => r.totals.scanningMs, cell: (r) => <span className="tabular">{formatDuration(r.totals.scanningMs)}</span>, className: "hidden sm:table-cell text-right" },
    { key: "nonscan", header: "Non-scanning", sortValue: (r) => r.totals.nonScanningMs, cell: (r) => <span className="tabular">{formatDuration(r.totals.nonScanningMs)}</span>, className: "hidden xl:table-cell text-right" },
    { key: "util", header: "Utilization", sortValue: (r) => r.utilization, cell: (r) => <span className="tabular">{pct(r.utilization)}</span>, className: "text-right" },
    {
      key: "flags",
      header: "Flags",
      cell: (r) => (
        <span className="text-xs">
          {r.missingClockOuts ? <span className="text-status-danger">{r.missingClockOuts} missing clock-out </span> : null}
          {r.pendingCorrections ? <span className="text-status-warning">{r.pendingCorrections} pending</span> : null}
          {!r.missingClockOuts && !r.pendingCorrections ? <span className="text-muted-foreground">—</span> : null}
        </span>
      ),
      className: "hidden md:table-cell",
    },
  ];

  const exportCsv = () => {
    downloadCsv(
      `${fileStem}.csv`,
      toCsv(
        ["Technologist", "Employee ID", "Days worked", "Shift h", "Lunch h", "Breaks h", "Working h", "Scanning h", "Non-scanning h", "Utilization %", "Missing clock-outs", "Pending corrections", "Approved corrections"],
        rows.map((r) => [
          `${r.tech.firstName} ${r.tech.lastName}`,
          r.tech.employeeId,
          r.daysWorked,
          hoursOf(r.totals.shiftMs),
          hoursOf(r.totals.lunchMs),
          hoursOf(r.totals.breakMs),
          hoursOf(r.totals.workingMs),
          hoursOf(r.totals.scanningMs),
          hoursOf(r.totals.nonScanningMs),
          Math.round(r.utilization * 100),
          r.missingClockOuts,
          r.pendingCorrections,
          r.approvedCorrections,
        ])
      )
    );
    toast.success("Attendance report exported");
  };

  return (
    <>
      <Tiles
        items={[
          { label: "Working hours", value: h1(working), hint: `${rows.length} technologists` },
          { label: "Scanning hours", value: h1(scanning), hint: `${pct(working ? scanning / working : 0)} of working time` },
          { label: "Missing clock-outs", value: String(missing), hint: "Excluded until corrected", tone: missing ? "warn" : undefined },
          { label: "Pending corrections", value: String(pending), hint: "Awaiting supervisor review", tone: pending ? "warn" : undefined },
        ]}
      />
      <Panel title="Working hours by technologist" description="Paid working time split into scanning and non-scanning work">
        {rows.length === 0 ? (
          <Empty>No shifts in this period.</Empty>
        ) : (
          <div className="px-(--card-spacing)">
            <HBarChart
              label="Working hours by technologist"
              rows={rows.map((r) => ({
                key: r.tech.id,
                label: `${r.tech.firstName} ${r.tech.lastName}`,
                values: { scan: r.totals.scanningMs / 3_600_000, nonscan: r.totals.nonScanningMs / 3_600_000 },
              }))}
              series={[SCAN, NONSCAN]}
              max={top}
              ticks={Array.from({ length: top / step + 1 }, (_, i) => i * step)}
              format={(v) => `${v.toFixed(v >= 10 || Number.isInteger(v) ? 0 : 1)}h`}
            />
          </div>
        )}
      </Panel>
      <Panel title="Attendance detail" action={<ExportButton onClick={exportCsv} disabled={!rows.length} />}>
        <DataTable rows={rows} columns={columns} rowKey={(r) => r.tech.id} pageSize={15} emptyMessage="No shifts in this period" />
      </Panel>
    </>
  );
}

// ── Utilization ─────────────────────────────────────────────────────────────

function UtilizationTab({ rows, hours, fileStem }: { rows: UtilizationRow[]; hours: number; fileStem: string }) {
  const totalMs = rows.reduce((n, r) => n + r.scanningMs, 0);
  const avg = rows.length ? rows.reduce((n, r) => n + r.utilization, 0) / rows.length : 0;
  const sessions = rows.reduce((n, r) => n + r.sessions, 0);
  const interruptions = rows.reduce((n, r) => n + r.interruptions, 0);

  const columns: Column<UtilizationRow>[] = [
    { key: "name", header: "Scanner", sortValue: (r) => r.scanner.name, cell: (r) => r.scanner.name },
    { key: "modality", header: "Modality", sortValue: (r) => r.scanner.modality, cell: (r) => r.scanner.modality, className: "hidden sm:table-cell" },
    { key: "sessions", header: "Sessions", sortValue: (r) => r.sessions, cell: (r) => <span className="tabular">{r.sessions}</span>, className: "text-right" },
    { key: "scan", header: "Session time", sortValue: (r) => r.scanningMs, cell: (r) => <span className="tabular">{formatDuration(r.scanningMs)}</span>, className: "text-right" },
    { key: "util", header: "Utilization", sortValue: (r) => r.utilization, cell: (r) => <span className="tabular font-semibold">{pct(r.utilization)}</span>, className: "text-right" },
    {
      key: "int",
      header: "Interruptions",
      sortValue: (r) => r.interruptions,
      cell: (r) => <span className={cn("tabular", r.interruptions > 0 && "font-semibold text-status-danger")}>{r.interruptions}</span>,
      className: "text-right",
    },
  ];

  const exportCsv = () => {
    downloadCsv(
      `${fileStem}.csv`,
      toCsv(
        ["Scanner", "Facility ID", "Modality", "Sessions", "Session hours", "Utilization %", "Interruptions", "Staffed hours per day"],
        rows.map((r) => [r.scanner.name, r.scanner.facilityId, r.scanner.modality, r.sessions, hoursOf(r.scanningMs), Math.round(r.utilization * 100), r.interruptions, hours])
      )
    );
    toast.success("Utilization report exported");
  };

  return (
    <>
      <Tiles
        items={[
          { label: "Average utilization", value: pct(avg), hint: `${rows.length} scanners` },
          { label: "Session time", value: h1(totalMs) },
          { label: "Sessions", value: String(sessions) },
          { label: "KVM interruptions", value: String(interruptions), tone: interruptions ? "warn" : undefined },
        ]}
      />
      <Panel
        title="Utilization by scanner"
        description={
          <span className="inline-flex items-center gap-1">
            <Info className="size-3" /> Session time ÷ ({hours}h staffed window × days). Change the window in Settings.
          </span>
        }
      >
        {rows.length === 0 ? (
          <Empty>No scanners in this scope.</Empty>
        ) : (
          <div className="px-(--card-spacing)">
            <HBarChart
              label="Utilization by scanner"
              rows={rows.map((r) => ({ key: r.scanner.id, label: r.scanner.name, values: { scan: r.utilization * 100 } }))}
              series={[{ ...SCAN, label: "Utilization" }]}
              max={100}
              ticks={[0, 25, 50, 75, 100]}
              format={(v) => `${Math.round(v)}%`}
            />
          </div>
        )}
      </Panel>
      <Panel title="Utilization detail" action={<ExportButton onClick={exportCsv} disabled={!rows.length} />}>
        <DataTable rows={rows} columns={columns} rowKey={(r) => r.scanner.id} pageSize={15} emptyMessage="No scanners" />
      </Panel>
    </>
  );
}

// ── Sessions ────────────────────────────────────────────────────────────────

function SessionsTab({ summary, fileStem, tz }: { summary: ReturnType<typeof sessionsReport>; fileStem: string; tz: string }) {
  const { catalog, now } = useStore();
  const scannerName = (id: string) => catalog.scanners.find((s) => s.id === id)?.name ?? id;
  const facilityName = (id: string) => catalog.facilities.find((f) => f.id === id)?.name ?? id;
  const techName = (id: string) => {
    const t = catalog.technologists.find((x) => x.id === id);
    return t ? `${t.firstName} ${t.lastName}` : "";
  };
  const series: Series[] = [
    { key: "completed", label: "Completed", color: "var(--viz-good)", icon: <CheckCircle2 className="size-3 text-status-success" /> },
    { key: "interrupted", label: "Disconnected / failed", color: "var(--viz-critical)", icon: <XCircle className="size-3 text-status-danger" /> },
  ];
  const max = Math.max(1, ...summary.byDay.map((d) => d.completed + d.interrupted));

  const exportCsv = () => {
    downloadCsv(
      `${fileStem}.csv`,
      toCsv(
        ["Session ID", "Facility", "Scanner", "KVM endpoint", "Technologist", "Vendor session ref", "Status", "Start (UTC)", "End (UTC)", "Duration min", "Completion notes"],
        summary.list.map((s) => [
          s.id,
          facilityName(s.facilityId),
          scannerName(s.scannerId),
          s.kvmEndpointId,
          techName(s.technologistId),
          s.vendorSessionRef ?? "",
          SESSION_STATUS[s.status].label,
          s.startedAt,
          s.endedAt ?? "",
          s.endedAt ? Math.round((Date.parse(s.endedAt) - Date.parse(s.startedAt)) / 60_000) : "",
          s.completionNotes ?? "",
        ])
      )
    );
    toast.success("Session report exported");
  };

  return (
    <>
      <Tiles
        items={[
          { label: "Sessions", value: String(summary.total) },
          { label: "Completed", value: String(summary.completed) },
          { label: "Interruption rate", value: pct(summary.interruptionRate), hint: `${summary.interrupted} disconnected or failed`, tone: summary.interrupted ? "warn" : undefined },
          { label: "Avg. completed duration", value: summary.completed ? formatDuration(summary.avgCompletedMs) : "—" },
        ]}
      />
      <Panel title="Sessions per day" description="Cancelled and still-open sessions are listed in the table below">
        {summary.total === 0 ? (
          <Empty>No sessions in this period.</Empty>
        ) : (
          <div className="px-(--card-spacing)">
            <ColumnChart
              label="Sessions per day"
              columns={summary.byDay.map((d) => ({
                key: d.day,
                label: formatDayKey(d.day, { weekday: "short", day: "numeric" }),
                values: { completed: d.completed, interrupted: d.interrupted },
              }))}
              series={series}
              max={max}
            />
          </div>
        )}
      </Panel>
      <Panel title="Session detail" action={<ExportButton onClick={exportCsv} disabled={!summary.total} />}>
        <DataTable
          rows={summary.list}
          columns={sessionColumns({ facilityName, scannerName, techName: (id) => techName(id) || "—", timeZone: tz, now })}
          rowKey={(s) => s.id}
          pageSize={15}
          emptyMessage="No sessions in this period"
        />
      </Panel>
    </>
  );
}
