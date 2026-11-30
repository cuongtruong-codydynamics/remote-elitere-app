"use client";

import { useMemo, useState } from "react";
import { Info, TriangleAlert } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge, StatusDot } from "@/components/status/StatusBadge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { addTotals, attendanceStateOf, type ShiftSummary } from "@/lib/attendance";
import { formatDuration } from "@/lib/dashboard";
import { ADJUSTMENT_STATUS, ATTENDANCE_STATE } from "@/lib/status";
import { useStore } from "@/lib/store";
import { dayKey, formatDayKey, formatTime, zoneAbbr } from "@/lib/time-zone";
import type { Technologist, TimeAdjustment } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EmptyWeekHint, WeekNav } from "./MyTimeView";
import { addDays } from "@/lib/time-zone";
import { AdjustmentChange, policyNote, ShiftTimeline, TotalsGrid } from "./parts";
import { ReviewForm } from "./ReviewForm";
import { summariesByDay, weekDays, weekStart } from "./week";

const hours = (ms: number) => `${(ms / 3_600_000).toFixed(1)}h`;

export function TeamTimeView() {
  const { settings, user, data, attendanceData, supervisors, now } = useStore();
  const tz = user?.timeZone ?? "UTC";
  const today = dayKey(now, tz);
  const [week, setWeek] = useState(() => weekStart(today));
  const [tab, setTab] = useState("timesheets");
  const [day, setDay] = useState<{ tech: Technologist; day: string } | null>(null);

  const techs = useMemo(
    () =>
      data.technologists
        .filter((t) => t.employmentStatus !== "terminated")
        .sort((a, b) => a.lastName.localeCompare(b.lastName)),
    [data.technologists]
  );
  const byTech = useMemo(
    () => new Map(techs.map((t) => [t.id, summariesByDay(attendanceData, t.id, tz, now)])),
    [techs, attendanceData, tz, now]
  );

  if (!user) return null;
  const techIds = new Set(techs.map((t) => t.id));
  const adjustments = attendanceData.adjustments.filter((a) => techIds.has(a.technologistId));
  const pending = adjustments.filter((a) => a.status === "pending").sort((a, b) => a.requestedAt.localeCompare(b.requestedAt));
  const reviewed = adjustments
    .filter((a) => a.status !== "pending")
    .sort((a, b) => (b.reviewedAt ?? "").localeCompare(a.reviewedAt ?? ""));
  const techName = (id: string) => {
    const t = techs.find((x) => x.id === id);
    return t ? `${t.firstName} ${t.lastName}` : id;
  };
  const reviewerName = (id?: string) => supervisors.find((s) => s.id === id)?.name ?? (id === user.id ? user.name : "Administrator");

  const states = techs.map((t) => attendanceStateOf(attendanceData, t.id, now).state);
  const count = (s: string) => states.filter((x) => x === s).length;
  const days = weekDays(week);
  const missingCount = techs.reduce(
    (n, t) => n + [...(byTech.get(t.id)?.values() ?? [])].flat().filter((s) => s.missingClockOut).length,
    0
  );

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-4">
      <PageHeader title="Time Tracking" description={`Times shown in ${zoneAbbr(now, tz)}. ${policyNote(settings.breakPolicy)}.`} />

      <section aria-label="On the clock now" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {(
          [
            ["working", "Working"],
            ["on_lunch", "On lunch"],
            ["on_break", "On break"],
            ["clocked_out", "Clocked out"],
          ] as const
        ).map(([k, label]) => (
          <div key={k} className="glass flex items-center gap-3 rounded-2xl p-4">
            <StatusDot tone={ATTENDANCE_STATE[k].tone} live={ATTENDANCE_STATE[k].live} />
            <div>
              <p className="tabular text-xl font-semibold">{count(k)}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => setTab("corrections")}
          className={cn(
            "glass col-span-2 flex items-center gap-3 rounded-2xl p-4 text-left lg:col-span-1",
            pending.length && "ring-1 ring-status-warning/40"
          )}
        >
          <TriangleAlert className={cn("size-4", pending.length ? "text-status-warning" : "text-muted-foreground")} />
          <div>
            <p className="tabular text-xl font-semibold">{pending.length}</p>
            <p className="text-xs text-muted-foreground">
              Corrections to review{missingCount ? ` · ${missingCount} missing clock-out` : ""}
            </p>
          </div>
        </button>
      </section>

      <Tabs value={tab} onValueChange={setTab} className="gap-4">
        <TabsList className="glass h-10! max-w-full justify-start overflow-x-auto rounded-xl p-1">
          <TabsTrigger value="timesheets" className="rounded-lg px-3">Timesheets</TabsTrigger>
          <TabsTrigger value="corrections" className="rounded-lg px-3">
            Corrections
            {pending.length ? (
              <span className="ml-1.5 rounded-full bg-status-warning/15 px-1.5 text-[11px] font-semibold text-status-warning">
                {pending.length}
              </span>
            ) : null}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="timesheets">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm font-semibold">Weekly timesheets</CardTitle>
                <CardDescription className="text-xs">
                  Paid working hours per day. Select a day for punches and totals.
                </CardDescription>
              </div>
              <WeekNav week={week} setWeek={setWeek} today={today} />
            </CardHeader>
            <CardContent className="overflow-x-auto px-0">
              {techs.length > 0 && techs.every((t) => days.every((d) => !byTech.get(t.id)?.get(d)?.length)) ? (
                <EmptyWeekHint onPrev={() => setWeek(addDays(week, -7))} />
              ) : null}
              <table className="w-full min-w-[960px] text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="py-2 pl-(--card-spacing) text-left font-medium">Technologist</th>
                    {days.map((d) => (
                      <th key={d} className={cn("py-2 text-center font-medium", d === today && "text-foreground")}>
                        {formatDayKey(d)}
                      </th>
                    ))}
                    <th className="py-2 text-right font-medium">Working</th>
                    <th className="py-2 text-right font-medium">Scanning</th>
                    <th className="py-2 pr-(--card-spacing) text-right font-medium">Utilization</th>
                  </tr>
                </thead>
                <tbody>
                  {techs.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-10 text-center text-muted-foreground">
                        No technologists in this facility scope
                      </td>
                    </tr>
                  ) : (
                    techs.map((t) => {
                      const map = byTech.get(t.id)!;
                      const weekSum = addTotals(days.flatMap((d) => (map.get(d) ?? []).map((s) => s.totals)));
                      const util = weekSum.workingMs ? Math.round((weekSum.scanningMs / weekSum.workingMs) * 100) : null;
                      return (
                        <tr key={t.id} className="border-b border-border/60 last:border-0">
                          <td className="py-2 pl-(--card-spacing)">
                            <p className="font-medium">
                              {t.firstName} {t.lastName}
                            </p>
                            <p className="text-xs text-muted-foreground">{t.modality}</p>
                          </td>
                          {days.map((d) => (
                            <DayCell
                              key={d}
                              longLunchMs={settings.longLunchMinutes * 60_000}
                              list={map.get(d) ?? []}
                              isToday={d === today}
                              future={d > today}
                              onOpen={() => setDay({ tech: t, day: d })}
                              label={`${t.firstName} ${t.lastName}, ${formatDayKey(d)}`}
                            />
                          ))}
                          <td className="tabular py-2 text-right font-semibold">{formatDuration(weekSum.workingMs)}</td>
                          <td className="tabular py-2 text-right">{formatDuration(weekSum.scanningMs)}</td>
                          <td className="tabular py-2 pr-(--card-spacing) text-right">{util === null ? "—" : `${util}%`}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
          <Legend longLunchMinutes={settings.longLunchMinutes} />
        </TabsContent>

        <TabsContent value="corrections" className="flex flex-col gap-4">
          {pending.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">Nothing to review. 🎉</CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {pending.map((a) => (
                <CorrectionCard key={a.id} adj={a} techName={techName(a.technologistId)} tz={tz} now={now} />
              ))}
            </div>
          )}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">Review history</CardTitle>
              <CardDescription className="text-xs">Approved changes override the effective time; originals are retained.</CardDescription>
            </CardHeader>
            <CardContent className="px-0">
              {reviewed.length === 0 ? (
                <p className="px-(--card-spacing) py-6 text-center text-sm text-muted-foreground">No reviewed corrections yet.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {reviewed.map((a) => (
                    <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 px-(--card-spacing) py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium">
                          {techName(a.technologistId)} · {formatDayKey(dayKey(a.originalAt ?? a.proposedAt, tz))}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {a.originalAt ? formatTime(a.originalAt, tz) : "Not recorded"} → {formatTime(a.proposedAt, tz)} ·{" "}
                          {reviewerName(a.reviewedBy)}: “{a.reviewNote}”
                        </p>
                      </div>
                      <StatusBadge meta={ADJUSTMENT_STATUS[a.status]} />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <DaySheet
        open={!!day}
        onOpenChange={(o) => !o && setDay(null)}
        tech={day?.tech}
        day={day?.day}
        list={day ? (byTech.get(day.tech.id)?.get(day.day) ?? []) : []}
        adjustments={adjustments}
        tz={tz}
        reviewerName={reviewerName}
      />
    </div>
  );
}

function DayCell({
  longLunchMs,
  list,
  isToday,
  future,
  onOpen,
  label,
}: {
  longLunchMs: number;
  list: ShiftSummary[];
  isToday: boolean;
  future: boolean;
  onOpen: () => void;
  label: string;
}) {
  if (list.length === 0) {
    return <td className={cn("py-2 text-center text-muted-foreground/50", isToday && "bg-accent/40")}>{future ? "" : "—"}</td>;
  }
  const t = addTotals(list.map((s) => s.totals));
  const missing = list.some((s) => s.missingClockOut);
  const open = list.some((s) => s.open);
  const pending = list.some((s) => s.pending.length > 0);
  const adjusted = list.some((s) => s.eff.clockInAdjusted || s.eff.clockOutAdjusted || s.breaks.some((b) => b.adjusted));
  const longLunch = t.lunchMs > longLunchMs;
  return (
    <td className={cn("p-1 text-center", isToday && "bg-accent/40")}>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${label}: ${missing ? "missing clock-out" : hours(t.workingMs)}`}
        className={cn(
          "tabular relative w-full rounded-lg px-1.5 py-1.5 text-sm font-medium transition-colors hover:bg-muted",
          missing && "bg-status-danger/10 text-status-danger hover:bg-status-danger/15",
          open && "text-status-info"
        )}
      >
        {missing ? "Missing" : hours(t.workingMs)}
        <span className="absolute top-1 right-1 flex gap-0.5">
          {pending ? <span className="size-1.5 rounded-full bg-status-warning" title="Correction pending" /> : null}
          {longLunch ? <span className="size-1.5 rounded-full bg-status-warning/60 ring-1 ring-status-warning" title="Long lunch" /> : null}
          {adjusted ? <span className="size-1.5 rounded-full bg-status-info" title="Adjusted" /> : null}
        </span>
      </button>
    </td>
  );
}

function Legend({ longLunchMinutes }: { longLunchMinutes: number }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-muted-foreground">
      <li className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-status-warning" /> Correction pending</li>
      <li className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-status-warning/60 ring-1 ring-status-warning" /> Lunch over {longLunchMinutes} min</li>
      <li className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-status-info" /> Adjusted by approval</li>
      <li className="flex items-center gap-1.5"><span className="font-medium text-status-info">7.2h</span> On the clock now</li>
      <li className="flex items-center gap-1.5"><span className="font-medium text-status-danger">Missing</span> No clock-out — excluded until corrected</li>
    </ul>
  );
}

function CorrectionCard({ adj, techName, tz, now }: { adj: TimeAdjustment; techName: string; tz: string; now: number }) {
  const ageH = Math.floor((now - Date.parse(adj.requestedAt)) / 3_600_000);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2 text-sm font-semibold">
          {techName}
          <span className="text-xs font-normal text-muted-foreground">
            Requested {ageH < 1 ? "just now" : `${ageH}h ago`}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <AdjustmentChange adj={adj} timeZone={tz} dayKeyOf={(iso) => dayKey(iso, tz)} />
        <blockquote className="border-l-2 border-brand-secondary/50 pl-3 text-sm">{adj.reason}</blockquote>
        <ReviewForm adjustmentId={adj.id} techName={techName} />
      </CardContent>
    </Card>
  );
}

function DaySheet({
  open,
  onOpenChange,
  tech,
  day,
  list,
  adjustments,
  tz,
  reviewerName,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  tech?: Technologist;
  day?: string;
  list: ShiftSummary[];
  adjustments: TimeAdjustment[];
  tz: string;
  reviewerName: (id?: string) => string;
}) {
  const shiftIds = new Set(list.map((s) => s.eff.shift.id));
  const history = adjustments.filter((a) => shiftIds.has(a.shiftId)).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  const name = tech ? `${tech.firstName} ${tech.lastName}` : "";
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto p-0 sm:max-w-xl">
        <SheetHeader className="border-b border-border px-6 pt-5 pb-4">
          <SheetTitle className="text-lg font-semibold">{name}</SheetTitle>
          <SheetDescription>{day ? formatDayKey(day, { weekday: "long", month: "long", day: "numeric" }) : ""}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-6 px-6 py-5">
          {list.map((s) => (
            <section key={s.eff.shift.id} className="flex flex-col gap-4">
              {s.missingClockOut ? (
                <p className="flex gap-2 rounded-xl border border-status-danger/30 bg-status-danger/10 p-3 text-sm">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-status-danger" />
                  No clock-out recorded. This shift counts as 0h until a correction is approved.
                </p>
              ) : null}
              <ShiftTimeline summary={s} timeZone={tz} />
              <TotalsGrid totals={s.totals} compact />
            </section>
          ))}
          <section className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold">Corrections</h3>
            {history.length === 0 ? (
              <p className="text-sm text-muted-foreground">No corrections for this day.</p>
            ) : (
              history.map((a) => (
                <div key={a.id} className="flex flex-col gap-2 rounded-2xl border border-border p-3">
                  <div className="flex items-center justify-between">
                    <StatusBadge meta={ADJUSTMENT_STATUS[a.status]} />
                    <span className="text-xs text-muted-foreground">
                      Requested {formatDayKey(dayKey(a.requestedAt, tz))}, {formatTime(a.requestedAt, tz)}
                    </span>
                  </div>
                  <AdjustmentChange adj={a} timeZone={tz} dayKeyOf={(iso) => dayKey(iso, tz)} />
                  <p className="text-sm">{a.reason}</p>
                  {a.status === "pending" ? (
                    <ReviewForm adjustmentId={a.id} techName={name} />
                  ) : (
                    <p className="flex gap-1.5 text-xs text-muted-foreground">
                      <Info className="mt-px size-3.5 shrink-0" />
                      {reviewerName(a.reviewedBy)}: {a.reviewNote}
                    </p>
                  )}
                </div>
              ))
            )}
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
