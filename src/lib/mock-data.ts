// Synthetic development data (§16: use synthetic data and simulated KVM
// connections). No patient information — ever.
import type {
  ActivityEvent,
  AppUser,
  ConnectionAlert,
  ConnectionStatus,
  Facility,
  KvmConnectionLog,
  KvmEndpoint,
  ManagedUser,
  Modality,
  Role,
  ScanSession,
  Scanner,
  ScannerOperationalStatus,
  Technologist,
  SystemSettings,
  AuditEntry,
  TechnologistAvailability,
  TimeAdjustment,
  WorkBreak,
  WorkShift,
} from "./types";
import { addDays, dayKey, startOfZonedDay } from "./time-zone";
import { appendAudit, mockIp, type AuditDraft } from "./audit";
import { DEFAULT_SETTINGS } from "./settings";

const SEED_UPDATED = "2026-11-01T16:00:00.000Z";

const facility = (
  id: string,
  name: string,
  address: string,
  city: string,
  state: string,
  zipCode: string,
  timeZone: string,
  contactName: string,
  contactPhone: string
): Facility => ({
  id,
  name,
  address,
  city,
  state,
  zipCode,
  timeZone,
  contactName,
  contactPhone,
  contactEmail: `${contactName.split(" ")[0].toLowerCase()}@${name.split(" ")[0].toLowerCase()}.example`,
  active: true,
  updatedAt: SEED_UPDATED,
});

export const SEED_FACILITIES: Facility[] = [
  facility("f1", "Bayview Imaging Center", "1200 Harbor Dr", "San Diego", "CA", "92101", "America/Los_Angeles", "Dana Whitfield", "(619) 555-0141"),
  facility("f2", "Summit Radiology", "455 Larimer St", "Denver", "CO", "80202", "America/Denver", "Marcus Lane", "(303) 555-0187"),
  facility("f3", "Lakeshore Medical Imaging", "900 N Lake Shore Dr", "Chicago", "IL", "60611", "America/Chicago", "Helen Ortiz", "(312) 555-0110"),
  facility("f4", "Harbor Point MRI", "77 Seaport Blvd", "Boston", "MA", "02210", "America/New_York", "Victor Nguyen", "(617) 555-0196"),
  facility("f5", "Desert Ridge Diagnostics", "3100 E Camelback Rd", "Phoenix", "AZ", "85016", "America/Phoenix", "Rosa Delgado", "(602) 555-0123"),
];

/** Sessions are authored compactly; `finalizeSession` fills the §11 fields. */
type SeedSession = Pick<ScanSession, "id" | "facilityId" | "scannerId" | "technologistId" | "status" | "startedAt"> & {
  endedAt?: string;
};

const NO_PREVIEW = new Set(["k3", "k7", "k10", "k14"]);

export const DEMO_USERS: Record<Role, AppUser> = {
  administrator: {
    id: "u1",
    name: "Alex Morgan",
    email: "alex.morgan@remotescan.example",
    role: "administrator",
    facilityIds: [],
    timeZone: "America/Los_Angeles",
  },
  supervisor: {
    id: "u2",
    name: "Priya Shah",
    email: "priya.shah@remotescan.example",
    role: "supervisor",
    facilityIds: ["f1", "f2", "f3"],
    timeZone: "America/Denver",
  },
  technologist: {
    id: "u3",
    name: "Jordan Lee",
    email: "jordan.lee@remotescan.example",
    role: "technologist",
    facilityIds: ["f1", "f4"],
    technologistId: "t1",
    timeZone: "America/Los_Angeles",
  },
  facility_user: {
    id: "u4",
    name: "Sam Rivera",
    email: "sam.rivera@bayview.example",
    role: "facility_user",
    facilityIds: ["f1"],
    timeZone: "America/Los_Angeles",
  },
};

const minutesAgo = (now: number, m: number) => new Date(now - m * 60_000).toISOString();

export interface SeedData {
  facilities: Facility[];
  scanners: Scanner[];
  technologists: Technologist[];
  users: ManagedUser[];
  sessions: ScanSession[];
  activity: ActivityEvent[];
  alerts: ConnectionAlert[];
  shifts: WorkShift[];
  breaks: WorkBreak[];
  adjustments: TimeAdjustment[];
  kvmEndpoints: KvmEndpoint[];
  kvmLogs: KvmConnectionLog[];
  audit: AuditEntry[];
  settings: SystemSettings;
}

/** Deterministic PRNG so the synthetic week looks the same on every load. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSeed(now = Date.now()): SeedData {
  const scanner = (
    n: number,
    facilityId: string,
    name: string,
    modality: Modality,
    manufacturer: string,
    model: string,
    connectionStatus: ConnectionStatus,
    operationalStatus: ScannerOperationalStatus,
    lastMin: number
  ): Scanner => ({
    id: `s${n}`,
    facilityId,
    name,
    modality,
    manufacturer,
    model,
    serialNumber: `${manufacturer.slice(0, 2).toUpperCase()}-${(48210 + n * 137).toString()}`,
    softwareVersion: modality === "MRI" ? `XA${50 + (n % 3)}` : `VB${20 + (n % 4)}`,
    kvmEndpointId: `k${n}`,
    connectionStatus,
    operationalStatus,
    lastConnectionAt: minutesAgo(now, lastMin),
    active: true,
  });

  const scanners: Scanner[] = [
    scanner(1, "f1", "MRI-1 Bayview", "MRI", "Siemens", "MAGNETOM Vida 3T", "online", "in_use", 1),
    scanner(2, "f1", "MRI-2 Bayview", "MRI", "GE", "SIGNA Premier", "online", "available", 2),
    scanner(3, "f1", "CT-1 Bayview", "CT", "Philips", "Incisive CT", "degraded", "available", 6),
    scanner(4, "f2", "MRI-1 Summit", "MRI", "Siemens", "MAGNETOM Sola 1.5T", "online", "in_use", 1),
    scanner(5, "f2", "MRI-2 Summit", "MRI", "Philips", "Ingenia Elition X", "disconnected", "offline", 42),
    scanner(6, "f3", "MRI-1 Lakeshore", "MRI", "GE", "SIGNA Architect", "online", "in_use", 1),
    scanner(7, "f3", "CT-1 Lakeshore", "CT", "Siemens", "SOMATOM go.Top", "online", "maintenance", 18),
    scanner(8, "f4", "MRI-1 Harbor Point", "MRI", "Siemens", "MAGNETOM Vida 3T", "online", "available", 3),
    scanner(9, "f4", "MRI-2 Harbor Point", "MRI", "GE", "SIGNA Hero", "online", "in_use", 1),
    scanner(10, "f5", "MRI-1 Desert Ridge", "MRI", "Canon", "Vantage Galan 3T", "unknown", "unknown", 95),
    scanner(11, "f5", "CT-1 Desert Ridge", "CT", "Canon", "Aquilion ONE", "online", "available", 4),
    scanner(12, "f2", "CT-1 Summit", "CT", "GE", "Revolution Apex", "online", "unavailable", 25),
  ];

  const tech = (
    n: number,
    firstName: string,
    lastName: string,
    modality: Modality,
    facilityIds: string[],
    availability: TechnologistAvailability,
    lastMin: number,
    shiftMin: number | null,
    licenseExpiresOn: string,
    licenseState: string
  ): Technologist => ({
    id: `t${n}`,
    employeeId: `EMP-${(1040 + n).toString()}`,
    firstName,
    lastName,
    email: `${firstName.toLowerCase()}.${lastName.toLowerCase().replace(/[^a-z]/g, "")}@remotescan.example`,
    phone: `(555) 010-${(1000 + n * 37).toString().slice(-4)}`,
    modality,
    certification: modality === "MRI" ? "ARRT (R)(MR)" : "ARRT (R)(CT)",
    licenseNumber: `${licenseState}-RT-${(72000 + n * 311).toString()}`,
    licenseState,
    licenseExpiresOn,
    supervisorId: "u2",
    employmentStatus: availability === "unavailable" ? "on_leave" : "active",
    facilityIds,
    availability,
    lastActivityAt: minutesAgo(now, lastMin),
    shiftStartedAt: shiftMin === null ? undefined : minutesAgo(now, shiftMin),
  });

  const technologists: Technologist[] = [
    tech(1, "Jordan", "Lee", "MRI", ["f1", "f4"], "offline", 900, null, "2027-08-31", "CA"),
    tech(2, "Maya", "Chen", "MRI", ["f2"], "in_session", 2, 240, "2027-03-15", "CO"),
    tech(3, "Carlos", "Diaz", "MRI", ["f3"], "in_session", 1, 300, "2026-12-20", "IL"),
    tech(4, "Aisha", "Bello", "MRI", ["f4"], "in_session", 3, 210, "2028-01-10", "MA"),
    tech(5, "Ethan", "Park", "MRI", ["f1", "f2"], "in_session", 1, 480, "2027-06-30", "CA"),
    tech(6, "Sofia", "Rossi", "CT", ["f3", "f5"], "on_lunch", 22, 280, "2027-11-05", "IL"),
    tech(7, "Liam", "O'Brien", "CT", ["f1"], "on_break", 8, 175, "2026-12-08", "CA"),
    tech(8, "Nora", "Haddad", "MRI", ["f5"], "available", 6, 95, "2027-09-22", "AZ"),
    tech(9, "Ben", "Okafor", "MRI", ["f2", "f3"], "offline", 610, null, "2027-02-28", "CO"),
    tech(10, "Grace", "Kim", "CT", ["f4", "f5"], "unavailable", 55, null, "2026-11-15", "MA"),
  ];

  const users: ManagedUser[] = [
    ...Object.values(DEMO_USERS).map((u, i) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      facilityIds: u.facilityIds,
      active: true,
      mfaEnrolled: true,
      lastLoginAt: minutesAgo(now, 30 + i * 95),
    })),
    { id: "u5", name: "Owen Brooks", email: "owen.brooks@remotescan.example", role: "supervisor" as const, facilityIds: ["f4", "f5"], active: true, mfaEnrolled: true, lastLoginAt: minutesAgo(now, 1440) },
    { id: "u6", name: "Leah Fischer", email: "leah.fischer@summit.example", role: "facility_user" as const, facilityIds: ["f2"], active: true, mfaEnrolled: false },
    { id: "u7", name: "Tomás Herrera", email: "tomas.herrera@remotescan.example", role: "administrator" as const, facilityIds: [], active: false, mfaEnrolled: true, lastLoginAt: minutesAgo(now, 60 * 24 * 40) },
  ];

  const sessions: SeedSession[] = [
    { id: "SS-10421", facilityId: "f1", scannerId: "s1", technologistId: "t5", status: "in_progress", startedAt: minutesAgo(now, 24) },
    { id: "SS-10422", facilityId: "f2", scannerId: "s4", technologistId: "t2", status: "in_progress", startedAt: minutesAgo(now, 12) },
    { id: "SS-10423", facilityId: "f3", scannerId: "s6", technologistId: "t3", status: "connected", startedAt: minutesAgo(now, 3) },
    { id: "SS-10424", facilityId: "f4", scannerId: "s9", technologistId: "t4", status: "in_progress", startedAt: minutesAgo(now, 38) },
    // Open requests waiting for a technologist (the Live Ops queue).
    { id: "SS-10425", facilityId: "f1", scannerId: "s2", technologistId: "", status: "requested", startedAt: minutesAgo(now, 4) },
    { id: "SS-10426", facilityId: "f4", scannerId: "s8", technologistId: "", status: "requested", startedAt: minutesAgo(now, 11) },
  ];
  // Completed/failed history across the day for the summary chart.
  const history: Array<[string, string, string, ScanSession["status"], number, number]> = [
    ["f1", "s2", "t5", "completed", 470, 35], ["f1", "s1", "t5", "completed", 420, 40],
    ["f2", "s4", "t2", "completed", 400, 30], ["f3", "s6", "t3", "completed", 380, 45],
    ["f4", "s8", "t4", "completed", 350, 30], ["f2", "s5", "t2", "disconnected", 330, 12],
    ["f1", "s1", "t5", "completed", 300, 38], ["f5", "s11", "t6", "completed", 290, 20],
    ["f3", "s6", "t3", "completed", 260, 42], ["f4", "s9", "t4", "completed", 230, 35],
    ["f1", "s2", "t7", "cancelled", 210, 5], ["f2", "s4", "t2", "completed", 180, 33],
    ["f1", "s1", "t5", "completed", 150, 36], ["f3", "s6", "t3", "failed", 120, 8],
    ["f4", "s8", "t4", "completed", 100, 31], ["f5", "s11", "t8", "completed", 80, 22],
    ["f1", "s2", "t7", "completed", 65, 30], ["f2", "s4", "t2", "completed", 50, 28],
  ];
  history.forEach(([facilityId, scannerId, technologistId, status, startAgo, dur], i) => {
    sessions.push({
      id: `SS-${10380 + i}`,
      facilityId,
      scannerId,
      technologistId,
      status,
      startedAt: minutesAgo(now, startAgo),
      endedAt: minutesAgo(now, startAgo - dur),
    });
  });

  const activity: ActivityEvent[] = (
    [
      { id: "a1", kind: "session", message: "Carlos Diaz connected to MRI-1 Lakeshore", facilityId: "f3", at: minutesAgo(now, 3) },
      { id: "a2", kind: "attendance", message: "Liam O'Brien started a break", facilityId: "f1", at: minutesAgo(now, 8) },
      { id: "a3", kind: "session", message: "Maya Chen started session SS-10422 on MRI-1 Summit", facilityId: "f2", at: minutesAgo(now, 12) },
      { id: "a4", kind: "connection", message: "CT-1 Bayview KVM latency elevated", facilityId: "f1", at: minutesAgo(now, 6) },
      { id: "a5", kind: "attendance", message: "Sofia Rossi started lunch", facilityId: "f3", at: minutesAgo(now, 22) },
      { id: "a6", kind: "session", message: "Ethan Park started session SS-10421 on MRI-1 Bayview", facilityId: "f1", at: minutesAgo(now, 24) },
      { id: "a7", kind: "connection", message: "MRI-2 Summit KVM disconnected", facilityId: "f2", at: minutesAgo(now, 42) },
      { id: "a8", kind: "admin", message: "Alex Morgan updated scanner CT-1 Lakeshore to Maintenance", facilityId: "f3", at: minutesAgo(now, 18) },
    ] satisfies ActivityEvent[]
  ).sort((a, b) => b.at.localeCompare(a.at));

  const alerts: ConnectionAlert[] = [
    { id: "al1", severity: "critical", scannerId: "s5", facilityId: "f2", message: "KVM endpoint unreachable for 42 min", at: minutesAgo(now, 42) },
    { id: "al2", severity: "warning", scannerId: "s3", facilityId: "f1", message: "Connection degraded — high latency", at: minutesAgo(now, 6) },
    { id: "al3", severity: "info", scannerId: "s10", facilityId: "f5", message: "No heartbeat received; status unknown", at: minutesAgo(now, 95) },
  ];

  const { shifts, breaks, adjustments, pastSessions } = createAttendanceSeed(now, technologists, scanners);
  sessions.push(...pastSessions);
  const fullSessions = sessions.map((x) => finalizeSession(x, scanners));

  const kvmEndpoints: KvmEndpoint[] = Array.from({ length: 16 }, (_, i) => ({
    id: `k${i + 1}`,
    label: `KVM-${String(i + 1).padStart(3, "0")}`,
    provider: "Mock" as const,
    supportsPreview: !NO_PREVIEW.has(`k${i + 1}`),
    active: true,
    notes: i >= 12 ? "Spare endpoint — not yet linked to a scanner." : "",
    registeredAt: "2026-10-15T17:00:00.000Z",
  }));
  const kvmLogs = createKvmLogs(now, fullSessions, scanners);
  const audit = createAuditSeed(now, adjustments, technologists);

  return {
    facilities: SEED_FACILITIES.map((f) => ({ ...f })),
    scanners,
    technologists,
    users,
    sessions: fullSessions,
    activity,
    alerts,
    shifts,
    breaks,
    adjustments,
    kvmEndpoints,
    kvmLogs,
    audit,
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)) as SystemSettings,
  };
}

/** A believable recent history so the audit log isn't empty on first load. */
function createAuditSeed(now: number, adjustments: TimeAdjustment[], technologists: Technologist[]): AuditEntry[] {
  const at = (m: number) => new Date(now - m * 60_000).toISOString();
  const who = (id: string) => ({ actorId: id, actorName: Object.values(DEMO_USERS).find((u) => u.id === id)?.name ?? "System", ipAddress: mockIp(id) });
  const drafts: AuditDraft[] = [
    { ...who("u1"), at: at(60 * 24 * 3), action: "update", entityType: "user", entityId: "u6", entityLabel: "Leah Fischer", summary: "Updated user Leah Fischer (facilityIds)", before: { facilityIds: [] }, after: { facilityIds: ["f2"] } },
    { ...who("u1"), at: at(60 * 24 * 2 + 30), action: "create", entityType: "kvm_endpoint", entityId: "k16", entityLabel: "KVM-016", summary: "Created KVM endpoint KVM-016", after: { label: "KVM-016", provider: "Mock", supportsPreview: true } },
    { ...who("u2"), at: at(60 * 11), action: "sign_in", entityType: "auth", entityId: "u2", entityLabel: "Priya Shah", summary: "Signed in (MFA)" },
    { ...who("u1"), at: at(60 * 9), action: "sign_in", entityType: "auth", entityId: "u1", entityLabel: "Alex Morgan", summary: "Signed in (MFA)" },
    { ...who("u1"), at: at(18), action: "update", entityType: "scanner", entityId: "s7", entityLabel: "CT-1 Lakeshore", summary: "Updated scanner CT-1 Lakeshore (operationalStatus)", before: { operationalStatus: "available" }, after: { operationalStatus: "maintenance" } },
  ];
  for (const a of adjustments) {
    if (a.status === "pending" || !a.reviewedAt) continue;
    drafts.push({
      ...who(a.reviewedBy ?? "u2"),
      at: a.reviewedAt,
      action: a.status === "approved" ? "approve" : "reject",
      entityType: "time_adjustment",
      entityId: a.id,
      entityLabel: `${a.target.replace("_", " ")} · ${(() => {
        const t = technologists.find((x) => x.id === a.technologistId);
        return t ? `${t.firstName} ${t.lastName}` : a.technologistId;
      })()}`,
      summary: `${a.status === "approved" ? "Approved" : "Rejected"} time correction (${a.target.replace("_", " ")})`,
      before: { status: "pending" },
      after: { status: a.status, reviewNote: a.reviewNote },
    });
  }
  drafts.sort((x, y) => x.at.localeCompare(y.at));
  return appendAudit([], drafts);
}

const HOLDING = new Set(["requested", "assigned", "connected", "in_progress", "disconnected"]);

function finalizeSession(x: SeedSession, scanners: Scanner[]): ScanSession {
  const sc = scanners.find((s) => s.id === x.scannerId);
  const live = HOLDING.has(x.status) && !x.endedAt;
  const launched = !["requested", "assigned", "cancelled"].includes(x.status);
  return {
    ...x,
    kvmEndpointId: sc?.kvmEndpointId ?? "",
    vendorSessionRef: launched ? `MOCK-${x.id.slice(3)}` : undefined,
    connectionStatus: live ? (launched ? "online" : "unknown") : "disconnected",
    requestedBy: "u2",
    createdAt: new Date(Date.parse(x.startedAt) - 2 * 60_000).toISOString(),
    modifiedAt: x.endedAt ?? x.startedAt,
    completionNotes: x.status === "completed" ? "Protocol completed as scheduled." : undefined,
  };
}

/** Connection history for today's sessions plus the seeded incidents. */
function createKvmLogs(now: number, sessions: ScanSession[], scanners: Scanner[]): KvmConnectionLog[] {
  const logs: KvmConnectionLog[] = [];
  let n = 0;
  const push = (l: Omit<KvmConnectionLog, "id">) => logs.push({ id: `kl-${++n}`, ...l });
  const dayAgo = now - 24 * 3_600_000;
  for (const s of sessions) {
    if (!s.vendorSessionRef || Date.parse(s.startedAt) < dayAgo) continue;
    push({ endpointId: s.kvmEndpointId, scannerId: s.scannerId, sessionId: s.id, technologistId: s.technologistId, event: "session_launched", detail: `Vendor session ${s.vendorSessionRef} created`, at: s.startedAt });
    if (s.status === "disconnected" && s.endedAt) {
      push({ endpointId: s.kvmEndpointId, scannerId: s.scannerId, sessionId: s.id, technologistId: s.technologistId, event: "interrupted", detail: "Heartbeat lost during session", at: s.endedAt });
    } else if (s.status === "failed" && s.endedAt) {
      push({ endpointId: s.kvmEndpointId, scannerId: s.scannerId, sessionId: s.id, technologistId: s.technologistId, event: "error", detail: "Provider returned SESSION_REJECTED", at: s.endedAt });
    } else if (s.endedAt) {
      push({ endpointId: s.kvmEndpointId, scannerId: s.scannerId, sessionId: s.id, technologistId: s.technologistId, event: "session_ended", detail: `Session ${s.status}`, at: s.endedAt });
    }
  }
  const at = (m: number) => new Date(now - m * 60_000).toISOString();
  const ep = (sid: string) => scanners.find((s) => s.id === sid)?.kvmEndpointId ?? "";
  push({ endpointId: ep("s5"), scannerId: "s5", event: "interrupted", detail: "Heartbeat lost — endpoint unreachable", at: at(42) });
  push({ endpointId: ep("s3"), scannerId: "s3", event: "degraded", detail: "Latency 380 ms (threshold 250 ms)", at: at(6) });
  push({ endpointId: ep("s10"), scannerId: "s10", event: "error", detail: "No heartbeat since provider restart", at: at(95) });
  for (const s of scanners) {
    if (s.connectionStatus === "online") push({ endpointId: s.kvmEndpointId, scannerId: s.id, event: "connected", detail: "Monitoring connection established", at: at(600) });
  }
  return logs.sort((a, b) => b.at.localeCompare(a.at));
}

/**
 * Seven days of synthetic attendance. Today's open shifts mirror each
 * technologist's live availability; past days include the anomalies the
 * supervisor workflow needs (missed clock-out, long lunch, corrections).
 */
function createAttendanceSeed(now: number, technologists: Technologist[], scanners: Scanner[]) {
  const rand = mulberry32(20261130);
  const tz = "America/Los_Angeles";
  const today = dayKey(now, tz);
  const iso = (ms: number) => new Date(ms).toISOString();
  const MIN = 60_000;
  const shifts: WorkShift[] = [];
  const breaks: WorkBreak[] = [];
  const pastSessions: SeedSession[] = [];
  let n = 0;
  const id = (p: string) => `${p}-${++n}`;

  // Today: open shifts that match live availability.
  const liveStart = new Map<string, number>();
  for (const t of technologists) {
    if (!t.shiftStartedAt) continue;
    const start = Date.parse(t.shiftStartedAt);
    liveStart.set(t.id, start);
    const shift: WorkShift = { id: id("ws"), technologistId: t.id, clockInAt: t.shiftStartedAt };
    shifts.push(shift);
    const elapsed = (now - start) / MIN;
    if (elapsed > 150) {
      breaks.push({ id: id("wb"), shiftId: shift.id, kind: "break", startAt: iso(start + 120 * MIN), endAt: iso(start + 132 * MIN) });
    }
    if (t.availability === "on_lunch") {
      breaks.push({ id: id("wb"), shiftId: shift.id, kind: "lunch", startAt: t.lastActivityAt });
    } else if (elapsed > 280) {
      breaks.push({ id: id("wb"), shiftId: shift.id, kind: "lunch", startAt: iso(start + 240 * MIN), endAt: iso(start + 270 * MIN) });
    }
    if (t.availability === "on_break") {
      breaks.push({ id: id("wb"), shiftId: shift.id, kind: "break", startAt: t.lastActivityAt });
    }
  }

  // Past six days.
  const ref: Record<string, WorkShift> = {};
  for (let d = 1; d <= 6; d++) {
    const day = addDays(today, -d);
    const dayStart = startOfZonedDay(day, tz);
    for (const t of technologists) {
      if (t.employmentStatus !== "active") continue;
      // Everyone gets one day off; t9 works part of the week.
      if ((Number(t.id.slice(1)) + d) % 7 === 0 || (t.id === "t9" && d > 3)) continue;
      const start = dayStart + (6.5 * 60 + Math.floor(rand() * 120)) * MIN;
      const length = (480 + Math.floor(rand() * 75)) * MIN;
      const end = start + length;
      // Near midnight the live shift began yesterday evening; skip a day
      // shift that would sit too close to it (no back-to-back doubles).
      const live = liveStart.get(t.id);
      if (live !== undefined && end > live - 8 * 60 * MIN) continue;
      const missing = t.id === "t3" && d === 2;
      const shift: WorkShift = { id: id("ws"), technologistId: t.id, clockInAt: iso(start), clockOutAt: missing ? undefined : iso(end) };
      shifts.push(shift);
      ref[`${t.id}:${d}`] = shift;

      const lunchStart = start + (225 + Math.floor(rand() * 45)) * MIN;
      const lunchLen = t.id === "t5" && d === 1 ? 62 : 30 + Math.floor(rand() * 10);
      const b1Start = start + (100 + Math.floor(rand() * 30)) * MIN;
      const b2Start = start + (370 + Math.floor(rand() * 40)) * MIN;
      const dayBreaks: WorkBreak[] = [
        { id: id("wb"), shiftId: shift.id, kind: "break", startAt: iso(b1Start), endAt: iso(b1Start + (10 + Math.floor(rand() * 8)) * MIN) },
        { id: id("wb"), shiftId: shift.id, kind: "lunch", startAt: iso(lunchStart), endAt: iso(lunchStart + lunchLen * MIN) },
        { id: id("wb"), shiftId: shift.id, kind: "break", startAt: iso(b2Start), endAt: iso(b2Start + (12 + Math.floor(rand() * 10)) * MIN) },
      ];
      breaks.push(...dayBreaks);

      // Sessions between breaks.
      const pool = scanners.filter((s) => t.facilityIds.includes(s.facilityId) && s.modality === t.modality);
      if (!pool.length) continue;
      let cursor = start + 15 * MIN;
      const busyUntil = missing ? start + 7 * 60 * MIN : end - 20 * MIN;
      while (cursor < busyUntil) {
        const dur = (25 + Math.floor(rand() * 25)) * MIN;
        const sEnd = cursor + dur;
        const hitsBreak = dayBreaks.some((b) => cursor < Date.parse(b.endAt!) && sEnd > Date.parse(b.startAt));
        if (!hitsBreak && sEnd < busyUntil) {
          const sc = pool[Math.floor(rand() * pool.length)];
          pastSessions.push({
            id: `SS-${9000 + pastSessions.length}`,
            facilityId: sc.facilityId,
            scannerId: sc.id,
            technologistId: t.id,
            status: rand() < 0.06 ? "disconnected" : "completed",
            startedAt: iso(cursor),
            endedAt: iso(sEnd),
          });
        }
        cursor = sEnd + (8 + Math.floor(rand() * 20)) * MIN;
      }
    }
  }

  // Corrections in every state.
  const adjustments: TimeAdjustment[] = [];
  const at = (ms: number) => iso(ms);
  const addAdj = (a: Omit<TimeAdjustment, "id">) => adjustments.push({ id: id("ta"), ...a });
  const s3 = ref["t3:2"];
  if (s3) {
    addAdj({
      technologistId: "t3", shiftId: s3.id, target: "clock_out", originalAt: undefined,
      proposedAt: at(Date.parse(s3.clockInAt) + 8.5 * 60 * MIN),
      reason: "Browser crashed at end of shift and I couldn't clock out. Left at 4:30 PM.",
      status: "pending", requestedBy: "t3", requestedAt: at(now - 14 * 60 * MIN),
    });
  }
  const s7 = ref["t7:2"];
  if (s7) {
    addAdj({
      technologistId: "t7", shiftId: s7.id, target: "clock_in", originalAt: s7.clockInAt,
      proposedAt: at(Date.parse(s7.clockInAt) - 22 * MIN),
      reason: "VPN outage at start of shift — I was online and scanning before I could clock in.",
      status: "pending", requestedBy: "t7", requestedAt: at(now - 30 * 60 * MIN),
    });
  }
  const s1 = ref["t1:1"];
  if (s1) {
    const b = breaks.find((x) => x.shiftId === s1.id && x.kind === "lunch")!;
    addAdj({
      technologistId: "t1", shiftId: s1.id, breakId: b.id, target: "break_end", originalAt: b.endAt,
      proposedAt: at(Date.parse(b.endAt!) - 10 * MIN),
      reason: "Ended lunch on time but the End lunch click didn't register until later.",
      status: "pending", requestedBy: "t1", requestedAt: at(now - 16 * 60 * MIN),
    });
  }
  const s2 = ref["t2:3"];
  if (s2) {
    addAdj({
      technologistId: "t2", shiftId: s2.id, target: "clock_out", originalAt: s2.clockOutAt,
      proposedAt: at(Date.parse(s2.clockOutAt!) + 25 * MIN),
      reason: "Stayed to finish a delayed exam at the facility's request.",
      status: "approved", requestedBy: "t2", requestedAt: at(now - 3 * 24 * 60 * MIN + 600 * MIN),
      reviewedBy: "u2", reviewedAt: at(now - 2 * 24 * 60 * MIN), reviewNote: "Confirmed with Summit Radiology — approved.",
    });
  }
  const s6 = ref["t6:4"];
  if (s6) {
    const b = breaks.find((x) => x.shiftId === s6.id && x.kind === "lunch")!;
    addAdj({
      technologistId: "t6", shiftId: s6.id, breakId: b.id, target: "break_end", originalAt: b.endAt,
      proposedAt: at(Date.parse(b.endAt!) - 20 * MIN),
      reason: "Think I came back from lunch earlier than recorded.",
      status: "rejected", requestedBy: "t6", requestedAt: at(now - 4 * 24 * 60 * MIN + 600 * MIN),
      reviewedBy: "u2", reviewedAt: at(now - 3 * 24 * 60 * MIN), reviewNote: "Session logs show no activity until the recorded time.",
    });
  }

  return { shifts, breaks, adjustments, pastSessions };
}
