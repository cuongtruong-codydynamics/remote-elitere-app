"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Clock, FilePen, Info, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/status/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { addTotals, attendanceStateOf, type ShiftSummary } from "@/lib/attendance";
import { formatDuration } from "@/lib/dashboard";
import { ADJUSTMENT_STATUS, ATTENDANCE_ACTION_LABEL, ATTENDANCE_STATE, allowedAttendanceActions } from "@/lib/status";
import { useStore } from "@/lib/store";
import { dayKey, formatDayKey, formatTime, zoneAbbr } from "@/lib/time-zone";
import type { AttendanceAction } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CorrectionSheet } from "./CorrectionSheet";
import { AdjustmentChange, policyNote, ShiftTimeline, TotalsGrid } from "./parts";
import { summariesByDay, weekDays, weekStart } from "./week";

export function MyTimeView() {
  const { settings, user, attendanceData, performAttendance, now } = useStore();
  const tz = user?.timeZone ?? "UTC";
  const techId = user?.technologistId ?? "";
  const today = dayKey(now, tz);
  const [week, setWeek] = useState(() => weekStart(today));
  const [confirmOut, setConfirmOut] = useState(false);
  const [correcting, setCorrecting] = useState<{ summary: ShiftSummary; day: string } | null>(null);

  const byDay = useMemo(() => summariesByDay(attendanceData, techId, tz, now), [attendanceData, techId, tz, now]);
  const state = attendanceStateOf(attendanceData, techId, now);
  const meta = ATTENDANCE_STATE[state.state];
  const todays = byDay.get(today) ?? [];
  const todayTotals = addTotals(todays.map((s) => s.totals));
  const days = weekDays(week);
  const weekTotals = addTotals(days.flatMap((d) => (byDay.get(d) ?? []).map((s) => s.totals)));
  const myRequests = attendanceData.adjustments
    .filter((a) => a.technologistId === techId)
    .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));

  const act = (a: AttendanceAction) => {
    if (a === "clock_out") return setConfirmOut(true);
    const r = performAttendance(a);
    if (r.ok) toast.success(`${ATTENDANCE_ACTION_LABEL[a]} recorded`);
    else toast.error(r.error);
  };

  if (!user) return null;
  const abbr = zoneAbbr(now, tz);

  return (
    <div className="mx-auto flex max-w-[1400px] flex-col gap-4">
      <PageHeader title="My time" description={`Times shown in ${abbr}. ${policyNote(settings.breakPolicy)}.`} />

      {/* Clock card */}
      <div className="glass flex flex-wrap items-center justify-between gap-5 rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <span
            className={cn(
              "flex size-14 items-center justify-center rounded-2xl",
              state.state === "working" && "bg-status-success/12 text-status-success",
              (state.state === "on_lunch" || state.state === "on_break") && "bg-status-warning/14 text-status-warning",
              state.state === "clocked_out" && "bg-muted text-muted-foreground"
            )}
          >
            <Clock className="size-7" />
          </span>
          <div>
            <StatusBadge meta={meta} className="text-sm" />
            <p className="tabular mt-1 text-2xl font-semibold tracking-tight">
              {state.state === "clocked_out"
                ? "Not clocked in"
                : `${formatDuration(now - Date.parse(state.since ?? new Date(now).toISOString()))}`}
            </p>
            <p className="text-sm text-muted-foreground">
              {state.state === "clocked_out"
                ? state.since
                  ? `Last clocked out ${formatDayKey(dayKey(state.since, tz))}, ${formatTime(state.since, tz)}`
                  : "Signing in doesn't start your shift."
                : `${meta.label} since ${formatTime(state.since!, tz)} · shift started ${formatTime(state.shift!.clockInAt, tz)}`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {allowedAttendanceActions(state.state).map((a, i) => (
            <Button
              key={a}
              size="lg"
              variant={a === "clock_out" ? "destructive" : i === 0 ? "default" : "outline"}
              className="h-11 rounded-xl px-5 text-sm"
              onClick={() => act(a)}
            >
              {ATTENDANCE_ACTION_LABEL[a]}
            </Button>
          ))}
        </div>
      </div>

      {/* Today */}
      <div className="grid gap-4 xl:grid-cols-[22rem_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Today</CardTitle>
            <CardDescription className="text-xs">{formatDayKey(today, { weekday: "long", month: "long", day: "numeric" })}</CardDescription>
          </CardHeader>
          <CardContent>
            {todays.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No punches yet today.</p>
            ) : (
              <div className="flex flex-col gap-5">
                {todays.map((s) => (
                  <ShiftTimeline key={s.eff.shift.id} summary={s} timeZone={tz} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Today&apos;s totals</CardTitle>
            <CardDescription className="text-xs">Live while you&apos;re on the clock</CardDescription>
          </CardHeader>
          <CardContent>
            <TotalsGrid totals={todayTotals} compact />
          </CardContent>
        </Card>
      </div>

      {/* Week */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-sm font-semibold">Timesheet</CardTitle>
            <CardDescription className="text-xs">
              Week of {formatDayKey(week, { month: "long", day: "numeric" })} · {formatDuration(weekTotals.workingMs)} worked ·{" "}
              {formatDuration(weekTotals.scanningMs)} scanning
            </CardDescription>
          </div>
          <WeekNav week={week} setWeek={setWeek} today={today} />
        </CardHeader>
        <CardContent className="overflow-x-auto px-0">
          {days.every((d) => !byDay.get(d)?.length) ? (
            <EmptyWeekHint onPrev={() => setWeek(addDaysKey(week, -7))} />
          ) : null}
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 pl-(--card-spacing) font-medium">Day</th>
                <th className="py-2 font-medium">In</th>
                <th className="py-2 font-medium">Out</th>
                <th className="py-2 text-right font-medium">Lunch</th>
                <th className="py-2 text-right font-medium">Breaks</th>
                <th className="py-2 text-right font-medium">Working</th>
                <th className="py-2 text-right font-medium">Scanning</th>
                <th className="py-2 pr-(--card-spacing) text-right font-medium"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {days.map((d) => {
                const list = byDay.get(d) ?? [];
                const t = addTotals(list.map((s) => s.totals));
                const first = list[0];
                const last = list[list.length - 1];
                const future = d > today;
                return (
                  <tr key={d} className={cn("border-b border-border/60 last:border-0", d === today && "bg-accent/40")}>
                    <td className="py-2.5 pl-(--card-spacing) font-medium">
                      {formatDayKey(d)}
                      {list.some((s) => s.missingClockOut) ? (
                        <span className="ml-2 inline-flex items-center gap-1 text-xs font-medium text-status-danger">
                          <TriangleAlert className="size-3" /> Missing clock-out
                        </span>
                      ) : null}
                      {t.lunchMs > settings.longLunchMinutes * 60_000 ? <span className="ml-2 text-xs text-status-warning">Long lunch</span> : null}
                      {list.some((s) => s.pending.length) ? (
                        <span className="ml-2 text-xs font-medium text-status-warning">Correction pending</span>
                      ) : null}
                    </td>
                    <td className="tabular py-2.5">{first ? formatTime(first.eff.clockInAt, tz) : "—"}</td>
                    <td className="tabular py-2.5">
                      {!last ? "—" : last.eff.clockOutAt ? formatTime(last.eff.clockOutAt, tz) : last.open ? "On the clock" : "—"}
                    </td>
                    <td className="tabular py-2.5 text-right">{list.length ? formatDuration(t.lunchMs) : "—"}</td>
                    <td className="tabular py-2.5 text-right">{list.length ? formatDuration(t.breakMs) : "—"}</td>
                    <td className="tabular py-2.5 text-right font-semibold">{list.length ? formatDuration(t.workingMs) : "—"}</td>
                    <td className="tabular py-2.5 text-right">{list.length ? formatDuration(t.scanningMs) : "—"}</td>
                    <td className="py-2.5 pr-(--card-spacing) text-right">
                      {last && !future && !last.open ? (
                        <Button variant="ghost" size="sm" onClick={() => setCorrecting({ summary: last, day: d })}>
                          <FilePen /> Correct
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Requests */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">My correction requests</CardTitle>
          <CardDescription className="text-xs">Original punches are always preserved for audit.</CardDescription>
        </CardHeader>
        <CardContent>
          {myRequests.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No requests yet.</p>
          ) : (
            <ul className="grid gap-3 lg:grid-cols-2">
              {myRequests.map((a) => (
                <li key={a.id} className="flex flex-col gap-2 rounded-2xl border border-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge meta={ADJUSTMENT_STATUS[a.status]} />
                    <span className="text-xs text-muted-foreground">Requested {formatDayKey(dayKey(a.requestedAt, tz))}</span>
                  </div>
                  <AdjustmentChange adj={a} timeZone={tz} dayKeyOf={(iso) => dayKey(iso, tz)} />
                  <p className="text-sm">{a.reason}</p>
                  {a.reviewNote ? (
                    <p className="flex gap-1.5 text-xs text-muted-foreground">
                      <Info className="mt-px size-3.5 shrink-0" /> Reviewer: {a.reviewNote}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmOut}
        onOpenChange={setConfirmOut}
        title="Clock out now?"
        description={`This ends your shift at ${formatTime(now, tz)}. Changes afterwards need supervisor approval.`}
        actionLabel="Clock out"
        destructive
        onConfirm={() => {
          const r = performAttendance("clock_out");
          if (r.ok) toast.success("Clocked out");
          else toast.error(r.error);
          setConfirmOut(false);
        }}
      />
      <CorrectionSheet
        open={!!correcting}
        onOpenChange={(o) => !o && setCorrecting(null)}
        summary={correcting?.summary ?? null}
        dayKey={correcting?.day ?? today}
      />
    </div>
  );
}

const addDaysKey = (ymd: string, n: number) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

/** Early in the week the grid is empty — point to last week's timesheet. */
export function EmptyWeekHint({ onPrev }: { onPrev: () => void }) {
  return (
    <div className="mx-(--card-spacing) mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/70 px-3 py-2 text-sm">
      <span className="text-muted-foreground">No shifts recorded this week yet.</span>
      <Button variant="ghost" size="sm" onClick={onPrev}>
        <ChevronLeft /> View last week
      </Button>
    </div>
  );
}

export function WeekNav({ week, setWeek, today }: { week: string; setWeek: (w: string) => void; today: string }) {
  const current = weekStart(today);
  const shift = (days: number) => setWeek(addDaysKey(week, days));
  return (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon" aria-label="Previous week" onClick={() => shift(-7)}>
        <ChevronLeft />
      </Button>
      <Button variant="outline" size="sm" className="h-8" disabled={week === current} onClick={() => setWeek(current)}>
        This week
      </Button>
      <Button variant="outline" size="icon" aria-label="Next week" disabled={week >= current} onClick={() => shift(7)}>
        <ChevronRight />
      </Button>
    </div>
  );
}
