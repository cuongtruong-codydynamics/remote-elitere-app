// Scanning session lifecycle (§11) and KVM session control (§8). Pure
// functions over the dataset so the API can mirror the same rules.
//
// Safety boundary: this app only *brokers* a vendor-approved remote session.
// It never sends scanner commands or keystrokes — clinical control stays in
// the vendor system, one active exam per technologist.
import { attendanceStateOf } from "./attendance";
import { daysUntil } from "./format";
import type { MutationResult } from "./master-data";
import type { SeedData } from "./mock-data";
import type {
  ActivityEvent,
  KvmConnectionLog,
  KvmLogEvent,
  ScanSession,
  Scanner,
  SessionStatus,
  Technologist,
} from "./types";

/** Statuses that reserve a scanner and a technologist (no double booking). */
export const HOLDING_STATUSES: readonly SessionStatus[] = [
  "requested",
  "assigned",
  "connected",
  "in_progress",
  "disconnected",
];

export const isHolding = (s: ScanSession) => HOLDING_STATUSES.includes(s.status) && !s.endedAt;

export interface SessionCtx {
  now: number;
  newId: (p: string) => string;
  actorName: string;
  actorId: string;
}

type Outcome = { next: SeedData; result: MutationResult };
const fail = (data: SeedData, error: string, field?: string): Outcome => ({ next: data, result: { ok: false, error, field } });

export function holdingSession(data: SeedData, by: { scannerId?: string; technologistId?: string }, exceptId?: string) {
  return data.sessions.find(
    (s) =>
      s.id !== exceptId &&
      isHolding(s) &&
      ((by.scannerId && s.scannerId === by.scannerId) || (by.technologistId && s.technologistId === by.technologistId))
  );
}

/** Why a scanner can't take a new session, or null if it can. */
export function scannerBlocker(data: SeedData, scanner: Scanner, exceptSessionId?: string): string | null {
  if (!scanner.active) return "Scanner is deactivated";
  if (!scanner.kvmEndpointId) return "No KVM endpoint linked";
  const endpoint = data.kvmEndpoints.find((k) => k.id === scanner.kvmEndpointId);
  if (!endpoint?.active) return "KVM endpoint is deactivated";
  if (scanner.operationalStatus === "maintenance") return "Scanner is in maintenance";
  if (scanner.operationalStatus === "offline" || scanner.connectionStatus === "disconnected") return "KVM is offline";
  if (scanner.operationalStatus === "unavailable") return "Scanner is unavailable";
  if (scanner.connectionStatus === "unknown") return "KVM status unknown";
  const held = holdingSession(data, { scannerId: scanner.id }, exceptSessionId);
  if (held) return `Reserved by ${held.id}`;
  return null;
}

/** Why a technologist can't take a session on `scanner`, or null if they can. */
export function technologistBlocker(
  data: SeedData,
  tech: Technologist,
  scanner: Scanner,
  now: number,
  exceptSessionId?: string
): string | null {
  if (tech.employmentStatus !== "active") return "Not in active employment";
  if (!tech.facilityIds.includes(scanner.facilityId)) return "Not assigned to this facility";
  if (tech.modality !== scanner.modality) return `${tech.modality} technologist`;
  if (daysUntil(tech.licenseExpiresOn, now) < 0) return "License expired";
  const state = attendanceStateOf(data, tech.id, now).state;
  if (state === "clocked_out") return "Not clocked in";
  if (state === "on_lunch") return "On lunch";
  if (state === "on_break") return "On break";
  const held = holdingSession(data, { technologistId: tech.id }, exceptSessionId);
  if (held) return `Already in ${held.id}`;
  return null;
}

// ── Internal helpers ────────────────────────────────────────────────────────

function update(data: SeedData, id: string, patch: Partial<ScanSession>, now: number): SeedData {
  const at = new Date(now).toISOString();
  return { ...data, sessions: data.sessions.map((s) => (s.id === id ? { ...s, ...patch, modifiedAt: at } : s)) };
}

function log(data: SeedData, s: ScanSession, event: KvmLogEvent, detail: string, ctx: SessionCtx): SeedData {
  const entry: KvmConnectionLog = {
    id: ctx.newId("kl"),
    endpointId: s.kvmEndpointId,
    scannerId: s.scannerId,
    sessionId: s.id,
    technologistId: s.technologistId || undefined,
    event,
    detail,
    at: new Date(ctx.now).toISOString(),
  };
  return { ...data, kvmLogs: [entry, ...data.kvmLogs].slice(0, 500) };
}

function activity(data: SeedData, s: ScanSession, message: string, ctx: SessionCtx): SeedData {
  const e: ActivityEvent = { id: ctx.newId("ev"), kind: "session", message, facilityId: s.facilityId, at: new Date(ctx.now).toISOString() };
  return { ...data, activity: [e, ...data.activity].slice(0, 50) };
}

function setScanner(data: SeedData, id: string, patch: Partial<Scanner>): SeedData {
  return { ...data, scanners: data.scanners.map((s) => (s.id === id ? { ...s, ...patch } : s)) };
}

function setTech(data: SeedData, id: string, patch: Partial<Technologist>): SeedData {
  if (!id) return data;
  return { ...data, technologists: data.technologists.map((t) => (t.id === id ? { ...t, ...patch } : t)) };
}

const nameOf = (data: SeedData, techId: string) => {
  const t = data.technologists.find((x) => x.id === techId);
  return t ? `${t.firstName} ${t.lastName}` : "Unassigned";
};
const scannerOf = (data: SeedData, id: string) => data.scanners.find((s) => s.id === id);

/** Releases scanner + technologist when a session ends. */
function release(data: SeedData, s: ScanSession, ctx: SessionCtx): SeedData {
  const at = new Date(ctx.now).toISOString();
  let next = data;
  const sc = scannerOf(next, s.scannerId);
  if (sc && sc.operationalStatus === "in_use") next = setScanner(next, sc.id, { operationalStatus: "available" });
  const tech = next.technologists.find((t) => t.id === s.technologistId);
  if (tech && tech.availability === "in_session") next = setTech(next, tech.id, { availability: "available", lastActivityAt: at });
  return next;
}

// ── MockKvmProvider (IKvmProvider stand-in, §8) ─────────────────────────────

/**
 * Simulates IKvmProvider.CreateAuthorizedSessionAsync. A real adapter is
 * added only after official vendor API documentation is obtained.
 */
export const MockKvmProvider = {
  name: "Mock",
  createAuthorizedSession(sessionId: string, now: number): { ok: true; ref: string } {
    return { ok: true, ref: `MOCK-${sessionId.replace(/^SS-/, "")}-${(now % 46656).toString(36).toUpperCase()}` };
  },
};

// ── Lifecycle ───────────────────────────────────────────────────────────────

export function createSession(
  data: SeedData,
  input: { scannerId: string; technologistId?: string },
  ctx: SessionCtx
): Outcome {
  const sc = scannerOf(data, input.scannerId);
  if (!sc) return fail(data, "Select a scanner", "scannerId");
  const blocker = scannerBlocker(data, sc);
  if (blocker) return fail(data, blocker, "scannerId");
  if (input.technologistId) {
    const t = data.technologists.find((x) => x.id === input.technologistId);
    if (!t) return fail(data, "Technologist not found", "technologistId");
    const tb = technologistBlocker(data, t, sc, ctx.now);
    if (tb) return fail(data, tb, "technologistId");
  }
  const seq = Math.max(10_000, ...data.sessions.map((s) => Number(s.id.replace(/\D/g, "")) || 0)) + 1;
  const at = new Date(ctx.now).toISOString();
  const s: ScanSession = {
    id: `SS-${seq}`,
    facilityId: sc.facilityId,
    scannerId: sc.id,
    kvmEndpointId: sc.kvmEndpointId,
    technologistId: input.technologistId ?? "",
    status: input.technologistId ? "assigned" : "requested",
    connectionStatus: "unknown",
    startedAt: at,
    requestedBy: ctx.actorId,
    createdAt: at,
    modifiedAt: at,
  };
  let next: SeedData = { ...data, sessions: [s, ...data.sessions] };
  next = activity(
    next,
    s,
    input.technologistId
      ? `${ctx.actorName} assigned ${s.id} on ${sc.name} to ${nameOf(data, s.technologistId)}`
      : `${ctx.actorName} requested ${s.id} on ${sc.name}`,
    ctx
  );
  return { next, result: { ok: true, id: s.id } };
}

/** Supervisor assignment, or a technologist accepting an open request. */
export function assignSession(data: SeedData, id: string, techId: string, ctx: SessionCtx): Outcome {
  const s = data.sessions.find((x) => x.id === id);
  if (!s) return fail(data, "Session not found");
  if (s.status !== "requested" && s.status !== "assigned") return fail(data, "Only open requests can be (re)assigned");
  const sc = scannerOf(data, s.scannerId);
  const t = data.technologists.find((x) => x.id === techId);
  if (!sc || !t) return fail(data, "Technologist not found", "technologistId");
  const tb = technologistBlocker(data, t, sc, ctx.now, id);
  if (tb) return fail(data, tb, "technologistId");
  let next = update(data, id, { technologistId: techId, status: "assigned" }, ctx.now);
  next = activity(next, s, `${s.id} on ${sc.name} assigned to ${t.firstName} ${t.lastName}`, ctx);
  return { next, result: { ok: true, id } };
}

/**
 * Launches the vendor-approved remote session for the assigned technologist.
 * Also used to reconnect after an interruption.
 */
export function launchSession(data: SeedData, id: string, techId: string, ctx: SessionCtx): Outcome {
  const s = data.sessions.find((x) => x.id === id);
  if (!s) return fail(data, "Session not found");
  if (s.technologistId !== techId) return fail(data, "Only the assigned technologist can launch this session");
  if (s.status !== "assigned" && s.status !== "disconnected") return fail(data, "This session can't be launched now");
  const sc = scannerOf(data, s.scannerId);
  const t = data.technologists.find((x) => x.id === techId);
  if (!sc || !t) return fail(data, "Session not found");
  const sb = scannerBlocker(data, sc, id);
  if (sb) return fail(data, sb);
  const tb = technologistBlocker(data, t, sc, ctx.now, id);
  if (tb) return fail(data, tb);

  const reconnect = s.status === "disconnected";
  const ref = reconnect && s.vendorSessionRef ? s.vendorSessionRef : MockKvmProvider.createAuthorizedSession(s.id, ctx.now).ref;
  const at = new Date(ctx.now).toISOString();
  let next = update(
    data,
    id,
    {
      status: reconnect ? "in_progress" : "connected",
      connectionStatus: "online",
      vendorSessionRef: ref,
      ...(reconnect ? {} : { startedAt: at }),
    },
    ctx.now
  );
  next = setScanner(next, sc.id, { operationalStatus: "in_use", lastConnectionAt: at });
  next = setTech(next, techId, { availability: "in_session", lastActivityAt: at });
  next = log(next, s, reconnect ? "recovered" : "session_launched", reconnect ? `Reconnected to ${ref}` : `Vendor session ${ref} created`, ctx);
  next = activity(next, s, `${t.firstName} ${t.lastName} ${reconnect ? "reconnected" : "connected"} to ${sc.name}`, ctx);
  return { next, result: { ok: true, id } };
}

export function startScan(data: SeedData, id: string, techId: string, ctx: SessionCtx): Outcome {
  const s = data.sessions.find((x) => x.id === id);
  if (!s) return fail(data, "Session not found");
  if (s.technologistId !== techId) return fail(data, "Only the assigned technologist can update this session");
  if (s.status !== "connected") return fail(data, "Connect to the vendor session first");
  const next = activity(update(data, id, { status: "in_progress" }, ctx.now), s, `${s.id} in progress`, ctx);
  return { next, result: { ok: true, id } };
}

// Dates (12/31/1980), long numbers (MRNs, accession IDs) or SSN-like patterns.
const PHI_PATTERN = /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|\b\d{7,}\b|\b\d{3}-\d{2}-\d{4}\b|\b(MRN|DOB|SSN|accession)\b/i;

/** Completion notes must stay operational (§11: no patient information). */
export function notesProblem(notes: string): string | null {
  if (notes.length > 500) return "Keep notes under 500 characters";
  if (PHI_PATTERN.test(notes)) return "Notes look like they contain patient identifiers (dates, ID numbers, MRN/DOB). Remove them.";
  return null;
}

export function completeSession(data: SeedData, id: string, techId: string, notes: string, ctx: SessionCtx): Outcome {
  const s = data.sessions.find((x) => x.id === id);
  if (!s) return fail(data, "Session not found");
  if (s.technologistId !== techId) return fail(data, "Only the assigned technologist can complete this session");
  if (s.status !== "in_progress" && s.status !== "connected") return fail(data, "Only a running session can be completed");
  const problem = notesProblem(notes.trim());
  if (problem) return fail(data, problem, "notes");
  const at = new Date(ctx.now).toISOString();
  let next = update(
    data,
    id,
    { status: "completed", connectionStatus: "disconnected", endedAt: at, completionNotes: notes.trim() || undefined },
    ctx.now
  );
  next = release(next, s, ctx);
  next = log(next, s, "session_ended", "Session completed — vendor session closed", ctx);
  next = activity(next, s, `${nameOf(data, techId)} completed ${s.id}`, ctx);
  return { next, result: { ok: true, id } };
}

/** Cancel before the vendor session starts (requested/assigned). */
export function cancelSession(data: SeedData, id: string, reason: string, ctx: SessionCtx): Outcome {
  const s = data.sessions.find((x) => x.id === id);
  if (!s) return fail(data, "Session not found");
  if (s.status !== "requested" && s.status !== "assigned") return fail(data, "Only sessions that haven't connected can be cancelled");
  if (reason.trim().length < 5) return fail(data, "Give a short reason", "reason");
  const at = new Date(ctx.now).toISOString();
  let next = update(data, id, { status: "cancelled", endedAt: at, completionNotes: `Cancelled: ${reason.trim()}` }, ctx.now);
  next = activity(next, s, `${ctx.actorName} cancelled ${s.id}`, ctx);
  return { next, result: { ok: true, id } };
}

/** Close an interrupted session that can't be recovered. */
export function failSession(data: SeedData, id: string, reason: string, ctx: SessionCtx): Outcome {
  const s = data.sessions.find((x) => x.id === id);
  if (!s) return fail(data, "Session not found");
  if (s.status !== "disconnected") return fail(data, "Only a disconnected session can be marked failed");
  if (reason.trim().length < 5) return fail(data, "Give a short reason", "reason");
  const at = new Date(ctx.now).toISOString();
  let next = update(data, id, { status: "failed", endedAt: at, completionNotes: `Failed: ${reason.trim()}` }, ctx.now);
  next = release(next, s, ctx);
  next = log(next, s, "error", `Session closed as failed: ${reason.trim()}`, ctx);
  next = activity(next, s, `${ctx.actorName} marked ${s.id} as failed`, ctx);
  return { next, result: { ok: true, id } };
}

/**
 * Realtime: the KVM link of `scannerId` dropped. Any running session is
 * interrupted and must be reconnected or closed by a person.
 */
export function interruptSessionsOn(data: SeedData, scannerId: string, ctx: SessionCtx): SeedData {
  let next = data;
  for (const s of data.sessions) {
    if (s.scannerId !== scannerId || !isHolding(s) || (s.status !== "connected" && s.status !== "in_progress")) continue;
    next = update(next, s.id, { status: "disconnected", connectionStatus: "disconnected" }, ctx.now);
    next = log(next, s, "interrupted", "Heartbeat lost during session", ctx);
  }
  return next;
}

export const SESSION_STEPS: SessionStatus[] = ["requested", "assigned", "connected", "in_progress", "completed"];
