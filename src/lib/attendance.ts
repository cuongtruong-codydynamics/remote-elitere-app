// Attendance & timesheet logic (§10). Pure functions over the mock dataset so
// the same rules can be mirrored by the API and unit-tested.
import type { MutationResult } from "./master-data";
import { allowedAttendanceActions } from "./status";
import type {
  AdjustmentTarget,
  AttendanceAction,
  AttendanceState,
  BreakPolicy,
  ScanSession,
  TimeAdjustment,
  WorkBreak,
  WorkShift,
} from "./types";

export const DEFAULT_BREAK_POLICY: BreakPolicy = { lunchPaid: false, paidBreakMinutes: 15 };

/** An open shift older than this is treated as a missed clock-out. */
export const MAX_SHIFT_HOURS = 16;
const MAX_SHIFT_MS = MAX_SHIFT_HOURS * 3_600_000;

export interface AttendanceData {
  shifts: WorkShift[];
  breaks: WorkBreak[];
  adjustments: TimeAdjustment[];
  sessions: ScanSession[];
  /** Configured in Settings; falls back to DEFAULT_BREAK_POLICY. */
  policy?: BreakPolicy;
}

type Outcome<D> = { next: D; result: MutationResult };
const fail = <D,>(data: D, error: string, field?: string): Outcome<D> => ({ next: data, result: { ok: false, error, field } });

// ── Effective times (original + latest approved adjustment) ─────────────────

function override(adjs: TimeAdjustment[], shiftId: string, target: AdjustmentTarget, breakId?: string) {
  let best: TimeAdjustment | undefined;
  for (const a of adjs) {
    if (a.status !== "approved" || a.shiftId !== shiftId || a.target !== target) continue;
    if (breakId && a.breakId !== breakId) continue;
    if (!best || (a.reviewedAt ?? "") > (best.reviewedAt ?? "")) best = a;
  }
  return best?.proposedAt;
}

export interface EffectiveShift {
  shift: WorkShift;
  clockInAt: string;
  clockOutAt?: string;
  clockInAdjusted: boolean;
  clockOutAdjusted: boolean;
}

export function effectiveShift(shift: WorkShift, adjs: TimeAdjustment[]): EffectiveShift {
  const inAdj = override(adjs, shift.id, "clock_in");
  const outAdj = override(adjs, shift.id, "clock_out");
  return {
    shift,
    clockInAt: inAdj ?? shift.clockInAt,
    clockOutAt: outAdj ?? shift.clockOutAt,
    clockInAdjusted: !!inAdj,
    clockOutAdjusted: !!outAdj,
  };
}

export interface EffectiveBreak {
  brk: WorkBreak;
  startAt: string;
  endAt?: string;
  adjusted: boolean;
}

export function effectiveBreak(b: WorkBreak, adjs: TimeAdjustment[]): EffectiveBreak {
  const s = override(adjs, b.shiftId, "break_start", b.id);
  const e = override(adjs, b.shiftId, "break_end", b.id);
  return { brk: b, startAt: s ?? b.startAt, endAt: e ?? b.endAt, adjusted: !!s || !!e };
}

/**
 * An open shift is a missed clock-out once it's older than MAX_SHIFT_HOURS,
 * or as soon as the technologist has clocked in again after it.
 */
export function isMissingClockOut(eff: EffectiveShift, now: number, data?: AttendanceData): boolean {
  if (eff.clockOutAt) return false;
  if (now - Date.parse(eff.clockInAt) > MAX_SHIFT_MS) return true;
  return !!data?.shifts.some(
    (o) =>
      o.technologistId === eff.shift.technologistId &&
      o.id !== eff.shift.id &&
      effectiveShift(o, data.adjustments).clockInAt > eff.clockInAt
  );
}

// ── Totals ──────────────────────────────────────────────────────────────────

export interface Totals {
  shiftMs: number;
  lunchMs: number;
  breakMs: number;
  unpaidMs: number;
  /** Paid working time: shift minus unpaid lunch/break time. */
  workingMs: number;
  scanningMs: number;
  nonScanningMs: number;
}

export const ZERO_TOTALS: Totals = {
  shiftMs: 0,
  lunchMs: 0,
  breakMs: 0,
  unpaidMs: 0,
  workingMs: 0,
  scanningMs: 0,
  nonScanningMs: 0,
};

type Interval = [number, number];

const clip = ([a, b]: Interval, [lo, hi]: Interval): Interval | null => {
  const s = Math.max(a, lo);
  const e = Math.min(b, hi);
  return e > s ? [s, e] : null;
};

/** Length of `iv` not covered by any of `holes`. */
function lengthMinus(iv: Interval, holes: Interval[]): number {
  let parts: Interval[] = [iv];
  for (const [hs, he] of holes) {
    parts = parts.flatMap(([s, e]) => {
      if (he <= s || hs >= e) return [[s, e] as Interval];
      const out: Interval[] = [];
      if (hs > s) out.push([s, hs]);
      if (he < e) out.push([he, e]);
      return out;
    });
  }
  return parts.reduce((n, [s, e]) => n + (e - s), 0);
}

export interface ShiftSummary {
  eff: EffectiveShift;
  breaks: EffectiveBreak[];
  totals: Totals;
  open: boolean;
  missingClockOut: boolean;
  pending: TimeAdjustment[];
}

export function summarizeShift(
  shift: WorkShift,
  data: AttendanceData,
  now: number,
  policy: BreakPolicy = data.policy ?? DEFAULT_BREAK_POLICY
): ShiftSummary {
  const eff = effectiveShift(shift, data.adjustments);
  const breaks = data.breaks
    .filter((b) => b.shiftId === shift.id)
    .map((b) => effectiveBreak(b, data.adjustments))
    .sort((a, b) => a.startAt.localeCompare(b.startAt));
  const pending = data.adjustments.filter((a) => a.shiftId === shift.id && a.status === "pending");
  const missingClockOut = isMissingClockOut(eff, now, data);
  const open = !eff.clockOutAt && !missingClockOut;

  // A missed clock-out has no reliable end, so it contributes nothing until
  // a supervisor approves a correction.
  if (missingClockOut) return { eff, breaks, totals: ZERO_TOTALS, open, missingClockOut, pending };

  const span: Interval = [Date.parse(eff.clockInAt), eff.clockOutAt ? Date.parse(eff.clockOutAt) : now];
  const shiftMs = Math.max(0, span[1] - span[0]);
  let lunchMs = 0;
  let breakMs = 0;
  let unpaidMs = 0;
  const holes: Interval[] = [];
  for (const b of breaks) {
    const iv = clip([Date.parse(b.startAt), b.endAt ? Date.parse(b.endAt) : span[1]], span);
    if (!iv) continue;
    holes.push(iv);
    const len = iv[1] - iv[0];
    if (b.brk.kind === "lunch") {
      lunchMs += len;
      if (!policy.lunchPaid) unpaidMs += len;
    } else {
      breakMs += len;
      unpaidMs += Math.max(0, len - policy.paidBreakMinutes * 60_000);
    }
  }
  const workingMs = Math.max(0, shiftMs - unpaidMs);

  // Scanning = session time inside the shift, excluding breaks.
  let scanningMs = 0;
  for (const s of data.sessions) {
    if (s.technologistId !== shift.technologistId) continue;
    const iv = clip([Date.parse(s.startedAt), s.endedAt ? Date.parse(s.endedAt) : now], span);
    if (iv) scanningMs += lengthMinus(iv, holes);
  }
  scanningMs = Math.min(scanningMs, workingMs);

  return {
    eff,
    breaks,
    totals: { shiftMs, lunchMs, breakMs, unpaidMs, workingMs, scanningMs, nonScanningMs: Math.max(0, workingMs - scanningMs) },
    open,
    missingClockOut,
    pending,
  };
}

export function addTotals(list: Totals[]): Totals {
  return list.reduce(
    (acc, t) => ({
      shiftMs: acc.shiftMs + t.shiftMs,
      lunchMs: acc.lunchMs + t.lunchMs,
      breakMs: acc.breakMs + t.breakMs,
      unpaidMs: acc.unpaidMs + t.unpaidMs,
      workingMs: acc.workingMs + t.workingMs,
      scanningMs: acc.scanningMs + t.scanningMs,
      nonScanningMs: acc.nonScanningMs + t.nonScanningMs,
    }),
    ZERO_TOTALS
  );
}

// ── Current state ───────────────────────────────────────────────────────────

export function currentShift(data: AttendanceData, techId: string, now: number): WorkShift | undefined {
  return data.shifts.find((s) => {
    if (s.technologistId !== techId) return false;
    const eff = effectiveShift(s, data.adjustments);
    return !eff.clockOutAt && !isMissingClockOut(eff, now, data);
  });
}

export function attendanceStateOf(
  data: AttendanceData,
  techId: string,
  now: number
): { state: AttendanceState; since?: string; shift?: WorkShift } {
  const shift = currentShift(data, techId, now);
  if (!shift) {
    const last = data.shifts
      .filter((s) => s.technologistId === techId && s.clockOutAt)
      .sort((a, b) => (b.clockOutAt ?? "").localeCompare(a.clockOutAt ?? ""))[0];
    return { state: "clocked_out", since: last?.clockOutAt };
  }
  const breaks = data.breaks.filter((b) => b.shiftId === shift.id).sort((a, b) => b.startAt.localeCompare(a.startAt));
  const openBreak = breaks.find((b) => !b.endAt);
  if (openBreak) return { state: openBreak.kind === "lunch" ? "on_lunch" : "on_break", since: openBreak.startAt, shift };
  const lastEnd = breaks.find((b) => b.endAt)?.endAt;
  return { state: "working", since: lastEnd && lastEnd > shift.clockInAt ? lastEnd : shift.clockInAt, shift };
}

/**
 * Records an attendance event with a server-generated UTC timestamp (§10).
 * Transitions are validated so shifts and breaks can never overlap.
 */
export function applyAttendance<D extends AttendanceData>(
  data: D,
  techId: string,
  action: AttendanceAction,
  now: number,
  newId: (p: string) => string
): Outcome<D> {
  const { state, shift } = attendanceStateOf(data, techId, now);
  if (!allowedAttendanceActions(state).includes(action)) {
    return fail(data, `Can't ${action.replace("_", " ")} while ${state.replace("_", " ")}`);
  }
  const at = new Date(now).toISOString();
  switch (action) {
    case "clock_in": {
      const created: WorkShift = { id: newId("ws"), technologistId: techId, clockInAt: at };
      return { next: { ...data, shifts: [...data.shifts, created] }, result: { ok: true, id: created.id } };
    }
    case "clock_out":
      return {
        next: { ...data, shifts: data.shifts.map((s) => (s.id === shift!.id ? { ...s, clockOutAt: at } : s)) },
        result: { ok: true, id: shift!.id },
      };
    case "start_lunch":
    case "start_break": {
      const created: WorkBreak = {
        id: newId("wb"),
        shiftId: shift!.id,
        kind: action === "start_lunch" ? "lunch" : "break",
        startAt: at,
      };
      return { next: { ...data, breaks: [...data.breaks, created] }, result: { ok: true, id: created.id } };
    }
    case "end_lunch":
    case "end_break": {
      const open = data.breaks.find((b) => b.shiftId === shift!.id && !b.endAt);
      if (!open) return fail(data, "No open break to end");
      return {
        next: { ...data, breaks: data.breaks.map((b) => (b.id === open.id ? { ...b, endAt: at } : b)) },
        result: { ok: true, id: open.id },
      };
    }
  }
}

// ── Corrections ─────────────────────────────────────────────────────────────

export interface CorrectionInput {
  shiftId: string;
  target: AdjustmentTarget;
  breakId?: string;
  proposedAt: string;
  reason: string;
}

/** Validate that the shift stays coherent if `extra` were approved. */
function validateWith(data: AttendanceData, shift: WorkShift, extra: TimeAdjustment, now: number): string | null {
  const adjs = [...data.adjustments.filter((a) => a.id !== extra.id), { ...extra, status: "approved" as const, reviewedAt: "~" }];
  const eff = effectiveShift(shift, adjs);
  const inMs = Date.parse(eff.clockInAt);
  const outMs = eff.clockOutAt ? Date.parse(eff.clockOutAt) : undefined;
  if (Date.parse(extra.proposedAt) > now) return "Time can't be in the future";
  if (outMs !== undefined && outMs <= inMs) return "Clock-out must be after clock-in";
  if (outMs !== undefined && outMs - inMs > MAX_SHIFT_MS) return `Shift can't exceed ${MAX_SHIFT_HOURS} hours`;
  const others = data.shifts.filter((s) => s.technologistId === shift.technologistId && s.id !== shift.id);
  for (const o of others) {
    const oe = effectiveShift(o, adjs);
    const os = Date.parse(oe.clockInAt);
    const oEnd = oe.clockOutAt ? Date.parse(oe.clockOutAt) : os;
    if (inMs < oEnd && (outMs ?? inMs) > os) return "This would overlap another shift";
  }
  for (const b of data.breaks.filter((x) => x.shiftId === shift.id)) {
    const eb = effectiveBreak(b, adjs);
    const bs = Date.parse(eb.startAt);
    const be = eb.endAt ? Date.parse(eb.endAt) : undefined;
    if (be !== undefined && be <= bs) return "Break end must be after its start";
    if (bs < inMs || (outMs !== undefined && (be ?? bs) > outMs)) return "Breaks must fall within the shift";
  }
  return null;
}

export function requestCorrection<D extends AttendanceData>(
  data: D,
  techId: string,
  input: CorrectionInput,
  requestedBy: string,
  now: number,
  newId: (p: string) => string
): Outcome<D> {
  const shift = data.shifts.find((s) => s.id === input.shiftId && s.technologistId === techId);
  if (!shift) return fail(data, "Shift not found");
  if (input.reason.trim().length < 10) return fail(data, "Explain the correction (at least 10 characters)", "reason");
  const isBreak = input.target === "break_start" || input.target === "break_end";
  const brk = isBreak ? data.breaks.find((b) => b.id === input.breakId && b.shiftId === shift.id) : undefined;
  if (isBreak && !brk) return fail(data, "Select the break to correct", "breakId");
  if (
    data.adjustments.some(
      (a) => a.status === "pending" && a.shiftId === shift.id && a.target === input.target && a.breakId === input.breakId
    )
  ) {
    return fail(data, "A correction for this time is already awaiting review", "target");
  }

  const eff = effectiveShift(shift, data.adjustments);
  const originalAt = brk
    ? input.target === "break_start"
      ? effectiveBreak(brk, data.adjustments).startAt
      : effectiveBreak(brk, data.adjustments).endAt
    : input.target === "clock_in"
      ? eff.clockInAt
      : eff.clockOutAt;
  if (originalAt === input.proposedAt) return fail(data, "Proposed time matches the current time", "proposedAt");

  const adj: TimeAdjustment = {
    id: newId("ta"),
    technologistId: techId,
    shiftId: shift.id,
    breakId: brk?.id,
    target: input.target,
    originalAt,
    proposedAt: input.proposedAt,
    reason: input.reason.trim(),
    status: "pending",
    requestedBy,
    requestedAt: new Date(now).toISOString(),
  };
  const err = validateWith(data, shift, adj, now);
  if (err) return fail(data, err, "proposedAt");
  return { next: { ...data, adjustments: [...data.adjustments, adj] }, result: { ok: true, id: adj.id } };
}

export function reviewCorrection<D extends AttendanceData>(
  data: D,
  adjustmentId: string,
  decision: "approved" | "rejected",
  note: string,
  reviewerId: string,
  now: number
): Outcome<D> {
  const adj = data.adjustments.find((a) => a.id === adjustmentId);
  if (!adj) return fail(data, "Correction not found");
  if (adj.status !== "pending") return fail(data, "This correction was already reviewed");
  if (note.trim().length < 5) return fail(data, "Add a review note (at least 5 characters)", "note");
  if (decision === "approved") {
    const shift = data.shifts.find((s) => s.id === adj.shiftId);
    if (!shift) return fail(data, "Shift not found");
    const err = validateWith(data, shift, adj, now);
    if (err) return fail(data, `Can't approve: ${err.toLowerCase()}`);
  }
  const reviewed: TimeAdjustment = {
    ...adj,
    status: decision,
    reviewedBy: reviewerId,
    reviewedAt: new Date(now).toISOString(),
    reviewNote: note.trim(),
  };
  return {
    next: { ...data, adjustments: data.adjustments.map((a) => (a.id === adjustmentId ? reviewed : a)) },
    result: { ok: true, id: adjustmentId },
  };
}

export const ADJUSTMENT_TARGET_LABEL: Record<AdjustmentTarget, string> = {
  clock_in: "Clock in",
  clock_out: "Clock out",
  break_start: "Break start",
  break_end: "Break end",
};
