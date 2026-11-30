import { z } from "zod";
import { US_TIME_ZONES } from "./schemas";
import type { SystemSettings } from "./types";

export const DEFAULT_SETTINGS: SystemSettings = {
  breakPolicy: { lunchPaid: false, paidBreakMinutes: 15 },
  longLunchMinutes: 45,
  defaultTimeZone: "America/Los_Angeles",
  operatingHoursPerDay: 12,
  notifications: { kvmDisconnect: true, kvmDegraded: true, correctionReminderHours: 24 },
  security: { sessionTimeoutMinutes: 30, mfaRequired: true },
};

const TZ = US_TIME_ZONES.map((t) => t.value) as [string, ...string[]];
const int = (min: number, max: number, label: string) =>
  z.coerce
    .number({ message: `${label} must be a number` })
    .int(`${label} must be a whole number`)
    .min(min, `${label} must be at least ${min}`)
    .max(max, `${label} must be at most ${max}`);

/** Form shape for Settings; validated again by the API. */
export const settingsSchema = z.object({
  lunchPaid: z.boolean(),
  paidBreakMinutes: int(0, 30, "Paid break minutes"),
  longLunchMinutes: int(15, 120, "Long lunch threshold"),
  defaultTimeZone: z.enum(TZ),
  operatingHoursPerDay: int(4, 24, "Operating hours"),
  kvmDegraded: z.boolean(),
  correctionReminderHours: int(1, 168, "Reminder"),
  sessionTimeoutMinutes: int(5, 120, "Session timeout"),
});
export type SettingsInput = z.infer<typeof settingsSchema>;

export function toSettingsInput(s: SystemSettings): SettingsInput {
  return {
    lunchPaid: s.breakPolicy.lunchPaid,
    paidBreakMinutes: s.breakPolicy.paidBreakMinutes,
    longLunchMinutes: s.longLunchMinutes,
    defaultTimeZone: s.defaultTimeZone,
    operatingHoursPerDay: s.operatingHoursPerDay,
    kvmDegraded: s.notifications.kvmDegraded,
    correctionReminderHours: s.notifications.correctionReminderHours,
    sessionTimeoutMinutes: s.security.sessionTimeoutMinutes,
  };
}

export function fromSettingsInput(v: SettingsInput): SystemSettings {
  return {
    breakPolicy: { lunchPaid: v.lunchPaid, paidBreakMinutes: v.paidBreakMinutes },
    longLunchMinutes: v.longLunchMinutes,
    defaultTimeZone: v.defaultTimeZone,
    operatingHoursPerDay: v.operatingHoursPerDay,
    notifications: { kvmDisconnect: true, kvmDegraded: v.kvmDegraded, correctionReminderHours: v.correctionReminderHours },
    security: { sessionTimeoutMinutes: v.sessionTimeoutMinutes, mfaRequired: true },
  };
}

/** Flat dotted view so the audit diff shows exactly which setting changed. */
export function flattenSettings(s: SystemSettings): Record<string, unknown> {
  return {
    "breakPolicy.lunchPaid": s.breakPolicy.lunchPaid,
    "breakPolicy.paidBreakMinutes": s.breakPolicy.paidBreakMinutes,
    longLunchMinutes: s.longLunchMinutes,
    defaultTimeZone: s.defaultTimeZone,
    operatingHoursPerDay: s.operatingHoursPerDay,
    "notifications.kvmDegraded": s.notifications.kvmDegraded,
    "notifications.correctionReminderHours": s.notifications.correctionReminderHours,
    "security.sessionTimeoutMinutes": s.security.sessionTimeoutMinutes,
  };
}
