import { ACTIVE_SESSION_STATUSES } from "./status";
import type {
  AppUser,
  Facility,
  ScanSession,
  Scanner,
  SessionStatus,
  Technologist,
} from "./types";

export const ALL_FACILITIES = "all";

/**
 * Facilities a user may see (§16 facility-level isolation). Administrators
 * see everything; everyone else is limited to their assignments. The API
 * enforces the same rule — this only shapes the UI.
 */
export function accessibleFacilities(user: AppUser, facilities: Facility[]): Facility[] {
  if (user.role === "administrator") return facilities;
  return facilities.filter((f) => user.facilityIds.includes(f.id));
}

/** Facility IDs in scope given the access list and the top-bar selection. */
export function scopeFacilityIds(accessible: Facility[], selected: string): Set<string> {
  const ids = accessible.map((f) => f.id);
  if (selected !== ALL_FACILITIES && ids.includes(selected)) return new Set([selected]);
  return new Set(ids);
}

export interface DashboardKpis {
  totalFacilities: number;
  totalScanners: number;
  kvmOnline: number;
  kvmOffline: number;
  activeSessions: number;
  techsOnline: number;
  techsOnBreak: number;
  workingHoursToday: number;
}

export function computeKpis(
  input: {
    facilityCount: number;
    scanners: Scanner[];
    technologists: Technologist[];
    sessions: ScanSession[];
  },
  now: number
): DashboardKpis {
  const { scanners, technologists, sessions } = input;
  const onBreak = technologists.filter(
    (t) => t.availability === "on_break" || t.availability === "on_lunch"
  ).length;
  const online = technologists.filter(
    (t) => t.availability === "available" || t.availability === "in_session"
  ).length;
  const workingMs = technologists.reduce((sum, t) => {
    if (!t.shiftStartedAt || t.availability === "offline") return sum;
    return sum + Math.max(0, now - Date.parse(t.shiftStartedAt));
  }, 0);

  return {
    totalFacilities: input.facilityCount,
    totalScanners: scanners.length,
    // Degraded still counts as online: the link is up, just slow.
    kvmOnline: scanners.filter(
      (s) => s.connectionStatus === "online" || s.connectionStatus === "degraded"
    ).length,
    kvmOffline: scanners.filter(
      (s) => s.connectionStatus === "disconnected" || s.connectionStatus === "unknown"
    ).length,
    activeSessions: sessions.filter((s) => ACTIVE_SESSION_STATUSES.includes(s.status)).length,
    techsOnline: online,
    techsOnBreak: onBreak,
    workingHoursToday: Math.round((workingMs / 3_600_000) * 10) / 10,
  };
}

export type SummaryBucketKey = "completed" | "active" | "issues";

export interface SummaryBucket {
  hourStart: number;
  completed: number;
  active: number;
  issues: number;
}

const ISSUE: readonly SessionStatus[] = ["disconnected", "failed", "cancelled"];

/** Sessions per hour for the last `hours` hours, newest last. */
export function sessionsByHour(
  sessions: ScanSession[],
  now: number,
  hours = 10
): SummaryBucket[] {
  const hourMs = 3_600_000;
  const currentHour = Math.floor(now / hourMs) * hourMs;
  const buckets: SummaryBucket[] = Array.from({ length: hours }, (_, i) => ({
    hourStart: currentHour - (hours - 1 - i) * hourMs,
    completed: 0,
    active: 0,
    issues: 0,
  }));
  for (const s of sessions) {
    const t = Math.floor(Date.parse(s.startedAt) / hourMs) * hourMs;
    const b = buckets.find((x) => x.hourStart === t);
    if (!b) continue;
    if (s.status === "completed") b.completed++;
    else if (ISSUE.includes(s.status)) b.issues++;
    else b.active++;
  }
  return buckets;
}

export function formatHours(h: number): string {
  return `${h.toLocaleString("en-US", { maximumFractionDigits: 1 })} h`;
}

export function formatDuration(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60_000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h ${m.toString().padStart(2, "0")}m` : `${m}m`;
}
