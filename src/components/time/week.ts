import { summarizeShift, type AttendanceData, type ShiftSummary } from "@/lib/attendance";
import { addDays, dayKey } from "@/lib/time-zone";
import type { WorkShift } from "@/lib/types";

/** Monday of the week containing `ymd`. */
export function weekStart(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sun
  return addDays(ymd, -((dow + 6) % 7));
}

export function weekDays(start: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** Shift summaries for one technologist, keyed by the clock-in day in `tz`. */
export function summariesByDay(
  data: AttendanceData,
  techId: string,
  tz: string,
  now: number
): Map<string, ShiftSummary[]> {
  const map = new Map<string, ShiftSummary[]>();
  const shifts: WorkShift[] = data.shifts
    .filter((s) => s.technologistId === techId)
    .sort((a, b) => a.clockInAt.localeCompare(b.clockInAt));
  for (const s of shifts) {
    const sum = summarizeShift(s, data, now);
    const k = dayKey(sum.eff.clockInAt, tz);
    map.set(k, [...(map.get(k) ?? []), sum]);
  }
  return map;
}

