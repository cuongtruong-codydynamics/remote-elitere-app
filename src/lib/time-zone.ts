// Time-zone helpers built on Intl only (no dependency). Attendance is stored
// in UTC (§10) and every conversion for display/input goes through here.

function zonedParts(ms: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(ms);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { y: get("year"), mo: get("month"), d: get("day"), h: get("hour"), mi: get("minute"), s: get("second") };
}

/** Offset of `timeZone` from UTC at instant `ms`, in ms (e.g. PT = -8h). */
export function zoneOffsetMs(ms: number, timeZone: string): number {
  const p = zonedParts(ms, timeZone);
  return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000;
}

/** "YYYY-MM-DD" calendar day of an instant in `timeZone`. */
export function dayKey(msOrIso: number | string, timeZone: string): string {
  const ms = typeof msOrIso === "string" ? Date.parse(msOrIso) : msOrIso;
  const p = zonedParts(ms, timeZone);
  return `${p.y}-${String(p.mo).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

/**
 * Wall-clock "YYYY-MM-DDTHH:mm" in `timeZone` → UTC epoch ms. Re-checks the
 * offset at the result so times on DST-change days land correctly.
 */
export function zonedInputToUtc(local: string, timeZone: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return NaN;
  const asUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  let guess = asUtc - zoneOffsetMs(asUtc, timeZone);
  guess = asUtc - zoneOffsetMs(guess, timeZone);
  return guess;
}

/** UTC instant → "YYYY-MM-DDTHH:mm" wall clock in `timeZone` (for inputs). */
export function utcToZonedInput(msOrIso: number | string, timeZone: string): string {
  const ms = typeof msOrIso === "string" ? Date.parse(msOrIso) : msOrIso;
  const p = zonedParts(ms, timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.y}-${pad(p.mo)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}`;
}

/** UTC ms of local midnight starting `ymd` in `timeZone`. */
export function startOfZonedDay(ymd: string, timeZone: string): number {
  return zonedInputToUtc(`${ymd}T00:00`, timeZone);
}

/** Add whole calendar days to a "YYYY-MM-DD" key. */
export function addDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

export function formatTime(msOrIso: number | string, timeZone: string, withZone = false): string {
  const ms = typeof msOrIso === "string" ? Date.parse(msOrIso) : msOrIso;
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
    ...(withZone ? { timeZoneName: "short" as const } : {}),
  }).format(ms);
}

/** "Mon, Nov 30" for a day key. */
export function formatDayKey(ymd: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { ...opts, timeZone: "UTC" }).format(Date.UTC(y, m - 1, d));
}

/** Short zone abbreviation at `ms`, e.g. "PST". */
export function zoneAbbr(ms: number, timeZone: string): string {
  return (
    new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" })
      .formatToParts(ms)
      .find((p) => p.type === "timeZoneName")?.value ?? timeZone
  );
}
