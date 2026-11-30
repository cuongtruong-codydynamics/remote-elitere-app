import { US_TIME_ZONES } from "./schemas";

/** Short label for an IANA zone, e.g. "Pacific (PT)". */
export function timeZoneLabel(tz: string): string {
  return US_TIME_ZONES.find((t) => t.value === tz)?.label ?? tz;
}

/**
 * Timestamps are stored in UTC (§10) and shown in the facility's or user's
 * zone, with the zone abbreviation so the reader knows which clock it is.
 */
export function formatDateTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
    timeZoneName: "short",
  }).format(new Date(iso));
}

/** Calendar date (YYYY-MM-DD) → "Aug 31, 2027", no zone shifting. */
export function formatDateOnly(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(
    Date.UTC(y, m - 1, d)
  );
}

/** Whole days from `now` until a YYYY-MM-DD date (negative = past). */
export function daysUntil(ymd: string, now: number): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return Math.floor((Date.UTC(y, m - 1, d) - now) / 86_400_000);
}
