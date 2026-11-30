// Report calculations (§13: /api/reports/attendance, /utilization,
// /scanning-sessions). Pure so the API can mirror them and tests can pin them.
import { addTotals, summarizeShift, type AttendanceData, type Totals } from "./attendance";
import { isHolding } from "./sessions";
import { addDays, dayKey } from "./time-zone";
import type { KvmConnectionLog, ScanSession, Scanner, Technologist } from "./types";

export interface Range {
  /** Inclusive "YYYY-MM-DD" bounds in `timeZone`. */
  from: string;
  to: string;
  timeZone: string;
}

export function daysIn(range: Range): string[] {
  const out: string[] = [];
  for (let d = range.from; d <= range.to; d = addDays(d, 1)) out.push(d);
  return out;
}

export const inRange = (iso: string, r: Range) => {
  const k = dayKey(iso, r.timeZone);
  return k >= r.from && k <= r.to;
};

// ── Attendance ──────────────────────────────────────────────────────────────

export interface AttendanceRow {
  tech: Technologist;
  daysWorked: number;
  totals: Totals;
  missingClockOuts: number;
  pendingCorrections: number;
  approvedCorrections: number;
  /** Scanning ÷ working, 0–1. */
  utilization: number;
}

export function attendanceReport(data: AttendanceData, techs: Technologist[], range: Range, now: number): AttendanceRow[] {
  return techs
    .map((tech) => {
      const shifts = data.shifts.filter((s) => s.technologistId === tech.id && inRange(s.clockInAt, range));
      const sums = shifts.map((s) => summarizeShift(s, data, now));
      const totals = addTotals(sums.map((s) => s.totals));
      const ids = new Set(shifts.map((s) => s.id));
      const adj = data.adjustments.filter((a) => ids.has(a.shiftId));
      return {
        tech,
        daysWorked: new Set(sums.map((s) => dayKey(s.eff.clockInAt, range.timeZone))).size,
        totals,
        missingClockOuts: sums.filter((s) => s.missingClockOut).length,
        pendingCorrections: adj.filter((a) => a.status === "pending").length,
        approvedCorrections: adj.filter((a) => a.status === "approved").length,
        utilization: totals.workingMs ? totals.scanningMs / totals.workingMs : 0,
      };
    })
    .filter((r) => r.daysWorked > 0 || r.missingClockOuts > 0)
    .sort((a, b) => b.totals.workingMs - a.totals.workingMs);
}

// ── Scanner utilization ─────────────────────────────────────────────────────

export interface UtilizationRow {
  scanner: Scanner;
  sessions: number;
  scanningMs: number;
  /** Session time ÷ staffed window (days × operating hours), 0–1. */
  utilization: number;
  interruptions: number;
}

/** Session time clipped to the range (open sessions run to `now`). */
function sessionMs(s: ScanSession, now: number) {
  if (s.status === "requested" || s.status === "assigned" || s.status === "cancelled") return 0;
  return Math.max(0, (s.endedAt ? Date.parse(s.endedAt) : now) - Date.parse(s.startedAt));
}

export function utilizationReport(
  sessions: ScanSession[],
  scanners: Scanner[],
  logs: KvmConnectionLog[],
  range: Range,
  operatingHoursPerDay: number,
  now: number
): UtilizationRow[] {
  const windowMs = daysIn(range).length * operatingHoursPerDay * 3_600_000;
  return scanners
    .map((scanner) => {
      const list = sessions.filter((s) => s.scannerId === scanner.id && inRange(s.startedAt, range));
      const scanningMs = list.reduce((n, s) => n + sessionMs(s, now), 0);
      return {
        scanner,
        sessions: list.filter((s) => s.status !== "cancelled").length,
        scanningMs,
        utilization: windowMs ? Math.min(1, scanningMs / windowMs) : 0,
        interruptions: logs.filter(
          (l) => l.scannerId === scanner.id && (l.event === "interrupted" || l.event === "error") && inRange(l.at, range)
        ).length,
      };
    })
    .sort((a, b) => b.utilization - a.utilization);
}

// ── Sessions ────────────────────────────────────────────────────────────────

export interface SessionDay {
  day: string;
  completed: number;
  interrupted: number;
  cancelled: number;
  open: number;
}

export interface SessionsSummary {
  list: ScanSession[];
  byDay: SessionDay[];
  total: number;
  completed: number;
  interrupted: number;
  avgCompletedMs: number;
  /** Interrupted ÷ (completed + interrupted), 0–1. */
  interruptionRate: number;
}

const INTERRUPTED = new Set(["disconnected", "failed"]);

export function sessionsReport(sessions: ScanSession[], range: Range, now: number): SessionsSummary {
  const list = sessions.filter((s) => inRange(s.startedAt, range)).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const byDay = daysIn(range).map((day) => {
    const d = list.filter((s) => dayKey(s.startedAt, range.timeZone) === day);
    return {
      day,
      completed: d.filter((s) => s.status === "completed").length,
      // An open "disconnected" session is still recoverable — count it as open.
      interrupted: d.filter((s) => INTERRUPTED.has(s.status) && !isHolding(s)).length,
      cancelled: d.filter((s) => s.status === "cancelled").length,
      open: d.filter((s) => isHolding(s)).length,
    };
  });
  const completed = list.filter((s) => s.status === "completed");
  const interrupted = list.filter((s) => INTERRUPTED.has(s.status) && !isHolding(s)).length;
  return {
    list,
    byDay,
    total: list.length,
    completed: completed.length,
    interrupted,
    avgCompletedMs: completed.length ? completed.reduce((n, s) => n + sessionMs(s, now), 0) / completed.length : 0,
    interruptionRate: completed.length + interrupted ? interrupted / (completed.length + interrupted) : 0,
  };
}
