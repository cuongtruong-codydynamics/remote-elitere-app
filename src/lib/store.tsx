"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ALL_FACILITIES, accessibleFacilities, scopeFacilityIds } from "./dashboard";
import * as md from "./master-data";
import * as ss from "./sessions";
import { appendAudit, diffCollection, mockIp, type AuditDraft, type DiffSpec } from "./audit";
import { flattenSettings, fromSettingsInput, type SettingsInput } from "./settings";
import { interruptSessionsOn } from "./sessions";
import { DEMO_USERS, createSeed, type SeedData } from "./mock-data";
import type { FacilityInput, KvmEndpointInput, ScannerInput, TechnologistInput, UserInput } from "./schemas";
import {
  applyAttendance,
  attendanceStateOf,
  requestCorrection as requestCorrectionFn,
  reviewCorrection as reviewCorrectionFn,
  type AttendanceData,
  type CorrectionInput,
} from "./attendance";
import type {
  AppUser,
  AttendanceAction,
  AttendanceState,
  ConnectionStatus,
  Facility,
  KvmConnectionLog,
  RealtimeStatus,
  Role,
  ScannerOperationalStatus,
  SystemSettings,
} from "./types";

const SESSION_KEY = "rs-demo-session";
const FACILITY_KEY = "rs-facility";
const TICK_MS = 6000;

interface StoredSession {
  role: Role;
}

interface StoreValue {
  hydrated: boolean;
  user: AppUser | null;
  signIn: (role: Role) => void;
  signOut: (reason?: "manual" | "timeout") => void;
  /** Effective system settings (readable by every role). */
  settings: SystemSettings;
  saveSettings: (input: SettingsInput) => md.MutationResult;

  /** Active facilities the user may access (top-bar scope options). */
  facilities: Facility[];
  selectedFacilityId: string;
  setSelectedFacilityId: (id: string) => void;
  /** Operational data: accessible + selected facility, active records only. */
  data: SeedData;
  /** Master data: every record the user may access, inactive included. */
  catalog: SeedData;
  /** Supervisor directory (names only) — visible to every role. */
  supervisors: { id: string; name: string; active: boolean }[];
  actions: MasterDataActions;
  sessionActions: SessionActions;
  /** IDs updated by the last realtime tick (rows flash briefly). */
  changedIds: ReadonlySet<string>;
  realtime: RealtimeStatus;
  lastUpdatedAt: number;
  now: number;

  /** Signed-in technologist's state, derived from shift records (§10). */
  attendance: AttendanceState;
  attendanceSince?: string;
  performAttendance: (action: AttendanceAction) => md.MutationResult;
  /** Shifts/breaks/corrections for technologists in access scope, plus their sessions. */
  attendanceData: AttendanceData;
  requestCorrection: (input: CorrectionInput) => md.MutationResult;
  reviewCorrection: (id: string, decision: "approved" | "rejected", note: string) => md.MutationResult;
}

export interface MasterDataActions {
  saveFacility: (input: FacilityInput, id?: string) => md.MutationResult;
  setFacilityActive: (id: string, active: boolean) => md.MutationResult;
  saveScanner: (input: ScannerInput, id?: string) => md.MutationResult;
  setScannerActive: (id: string, active: boolean) => md.MutationResult;
  saveTechnologist: (input: TechnologistInput, id?: string) => md.MutationResult;
  saveUser: (input: UserInput, id?: string) => md.MutationResult;
  setUserActive: (id: string, active: boolean) => md.MutationResult;
  saveKvmEndpoint: (input: KvmEndpointInput, id?: string) => md.MutationResult;
  setKvmEndpointActive: (id: string, active: boolean) => md.MutationResult;
}

/** Session workflow (§11). Authorization is checked here, rules in lib/sessions. */
export interface SessionActions {
  create: (input: { scannerId: string; technologistId?: string }) => md.MutationResult;
  assign: (id: string, technologistId: string) => md.MutationResult;
  /** Technologist takes an open request. */
  accept: (id: string) => md.MutationResult;
  launch: (id: string) => md.MutationResult;
  start: (id: string) => md.MutationResult;
  complete: (id: string, notes: string) => md.MutationResult;
  cancel: (id: string, reason: string) => md.MutationResult;
  fail: (id: string, reason: string) => md.MutationResult;
}

const StoreContext = createContext<StoreValue | null>(null);

type AuditKey = "facilities" | "scanners" | "technologists" | "users" | "kvmEndpoints" | "adjustments" | "sessions";

const flip = (b: Record<string, unknown> | undefined, a: Record<string, unknown>) =>
  b && b.active !== a.active ? (a.active ? "reactivate" : "deactivate") : undefined;

/** How each audited collection is labelled and which changes count. */
function auditSpecs(d: SeedData): Record<AuditKey, DiffSpec> {
  const techName = (id: unknown) => {
    const t = d.technologists.find((x) => x.id === id);
    return t ? `${t.firstName} ${t.lastName}` : String(id || "unassigned");
  };
  return {
    facilities: { entityType: "facility", label: (r) => String(r.name), action: flip },
    scanners: { entityType: "scanner", label: (r) => String(r.name), action: flip, ignore: ["operationalStatus"] },
    technologists: { entityType: "technologist", label: (r) => `${r.firstName} ${r.lastName}` },
    users: { entityType: "user", label: (r) => String(r.name), action: flip, ignore: ["lastLoginAt"] },
    kvmEndpoints: { entityType: "kvm_endpoint", label: (r) => String(r.label), action: flip },
    adjustments: {
      entityType: "time_adjustment",
      label: (r) => `${String(r.target).replace("_", " ")} · ${techName(r.technologistId)}`,
      action: (b, a) => (!b ? "request" : a.status === "approved" ? "approve" : a.status === "rejected" ? "reject" : undefined),
    },
    sessions: {
      entityType: "session",
      label: (r) => String(r.id),
      ignore: ["startedAt", "endedAt", "vendorSessionRef", "completionNotes"],
      action: (b, a) => {
        if (!b) return "create";
        if (b.technologistId !== a.technologistId) return "assign";
        if (a.status === "connected" && b.status === "assigned") return "launch";
        if (a.status === "cancelled") return "cancel";
        if (a.status === "failed") return "fail";
        // Scan start/complete/reconnect are operational, not audit events.
        return null;
      },
    },
  };
}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage blocked — demo session simply won't persist
  }
}

const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];

/**
 * Simulates one SignalR push from the KVM monitor (MockKvmProvider status
 * polling). Scanner "in use" only ever comes from sessions; a dropped link
 * interrupts the running session until a person reconnects or closes it.
 * Replaced by the real hub client once the API exists.
 */
function simulateTick(prev: SeedData, now: number): { next: SeedData; changed: string[] } {
  const at = new Date(now).toISOString();
  const ctx = { now, newId: (p: string) => `${p}-${now.toString(36)}${Math.random().toString(36).slice(2, 5)}`, actorName: "System", actorId: "system" };
  const changed: string[] = [];
  const roll = Math.random();

  if (roll < 0.55) {
    const live = prev.scanners.filter((x) => x.active && x.kvmEndpointId);
    if (!live.length) return { next: prev, changed };
    const s = pick(live);
    const from = s.connectionStatus;
    const conn: ConnectionStatus =
      from === "disconnected" || from === "unknown"
        ? Math.random() < 0.5 ? "online" : from
        : from === "degraded"
          ? pick(["online", "online", "degraded", "disconnected"])
          : pick(["online", "online", "online", "online", "online", "online", "degraded", "degraded", "disconnected"]);
    if (conn === from) return { next: prev, changed };

    const recovering = from === "disconnected" || from === "unknown";
    const op: ScannerOperationalStatus =
      conn === "disconnected" ? "offline" : recovering && s.operationalStatus === "offline" ? "available" : s.operationalStatus;
    let next: SeedData = {
      ...prev,
      scanners: prev.scanners.map((x) => (x.id === s.id ? { ...x, connectionStatus: conn, operationalStatus: op, lastConnectionAt: at } : x)),
    };
    changed.push(s.id);

    const event: KvmConnectionLog["event"] =
      conn === "disconnected" ? "interrupted" : conn === "degraded" ? "degraded" : recovering ? "connected" : "recovered";
    const detail =
      conn === "disconnected"
        ? "Heartbeat lost — endpoint unreachable"
        : conn === "degraded"
          ? `Latency ${260 + Math.floor(Math.random() * 300)} ms (threshold 250 ms)`
          : recovering
            ? "Monitoring connection re-established"
            : "Latency back to normal";
    next.kvmLogs = [
      { id: ctx.newId("kl"), endpointId: s.kvmEndpointId, scannerId: s.id, event, detail, at },
      ...next.kvmLogs,
    ].slice(0, 500);

    // Alerts reflect current problems only.
    const others = next.alerts.filter((a) => a.scannerId !== s.id);
    next.alerts =
      conn === "online" || (conn === "degraded" && !prev.settings.notifications.kvmDegraded)
        ? others
        : [
            {
              id: ctx.newId("al"),
              severity: conn === "disconnected" ? ("critical" as const) : ("warning" as const),
              scannerId: s.id,
              facilityId: s.facilityId,
              message: conn === "disconnected" ? "KVM endpoint unreachable" : "Connection degraded — high latency",
              at,
            },
            ...others,
          ].slice(0, 8);

    if (conn === "disconnected") {
      const before = next.sessions;
      next = interruptSessionsOn(next, s.id, ctx);
      next.sessions.forEach((x, i) => x !== before[i] && changed.push(x.id));
    }
    const msg =
      conn === "disconnected"
        ? `${s.name} KVM disconnected`
        : conn === "degraded"
          ? `${s.name} KVM latency elevated`
          : `${s.name} KVM ${recovering ? "back online" : "latency normal"}`;
    next.activity = [{ id: ctx.newId("ev"), kind: "connection" as const, message: msg, facilityId: s.facilityId, at }, ...next.activity].slice(0, 50);
    return { next, changed };
  }

  if (roll < 0.7) {
    // Another technologist's connected session starts scanning.
    const c = prev.sessions.find((x) => x.status === "connected" && !x.endedAt && x.technologistId !== "t1");
    if (c) {
      changed.push(c.id);
      return {
        next: { ...prev, sessions: prev.sessions.map((x) => (x.id === c.id ? { ...x, status: "in_progress" as const, modifiedAt: at } : x)) },
        changed,
      };
    }
  }
  return { next: prev, changed };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [session, setSession] = useState<StoredSession | null>(null);
  const [selectedFacilityId, setSelected] = useState<string>(ALL_FACILITIES);
  const [raw, setRaw] = useState<SeedData>(() => createSeed(0));
  const [changedIds, setChangedIds] = useState<ReadonlySet<string>>(new Set());
  const [realtime, setRealtime] = useState<RealtimeStatus>("reconnecting");
  const [now, setNow] = useState(0);
  const [lastUpdatedAt, setLastUpdatedAt] = useState(0);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Source of truth for the simulator so the tick stays outside state updaters.
  const rawRef = useRef<SeedData>(raw);

  // Client-only bootstrap: seed relative to the real clock + restore session.
  useEffect(() => {
    const t = Date.now();
    rawRef.current = createSeed(t);
    setRaw(rawRef.current);
    setNow(t);
    setLastUpdatedAt(t);
    setSession(readJson<StoredSession>(SESSION_KEY));
    setSelected(readJson<string>(FACILITY_KEY) ?? ALL_FACILITIES);
    setHydrated(true);
  }, []);

  // Mock realtime hub.
  useEffect(() => {
    if (!hydrated || !session) return;
    const connect = setTimeout(() => setRealtime("live"), 700);
    const tick = setInterval(() => {
      const t = Date.now();
      const { next, changed } = simulateTick(rawRef.current, t);
      rawRef.current = next;
      setRaw(next);
      setNow(t);
      setLastUpdatedAt(t);
      if (changed.length) {
        setChangedIds(new Set(changed));
        if (flashTimer.current) clearTimeout(flashTimer.current);
        flashTimer.current = setTimeout(() => setChangedIds(new Set()), 1000);
      }
    }, TICK_MS);
    const onOffline = () => setRealtime("offline");
    const onOnline = () => {
      setRealtime("reconnecting");
      setTimeout(() => setRealtime("live"), 900);
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      clearTimeout(connect);
      clearInterval(tick);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, [hydrated, session]);

  const user = session ? DEMO_USERS[session.role] : null;

  // Authentication events are audited (§16) — separate from attendance.
  const recordAuth = useCallback((u: AppUser, action: "sign_in" | "sign_out", detail: string) => {
    const draft: AuditDraft = {
      at: new Date().toISOString(),
      actorId: u.id,
      actorName: u.name,
      ipAddress: mockIp(u.id),
      action,
      entityType: "auth",
      entityId: u.id,
      entityLabel: u.name,
      summary: detail,
    };
    const next = { ...rawRef.current, audit: appendAudit(rawRef.current.audit, [draft]) };
    rawRef.current = next;
    setRaw(next);
  }, []);

  const signIn = useCallback(
    (role: Role) => {
      const s: StoredSession = { role };
      writeJson(SESSION_KEY, s);
      writeJson(FACILITY_KEY, null);
      setSelected(ALL_FACILITIES);
      setSession(s);
      recordAuth(DEMO_USERS[role], "sign_in", "Signed in (MFA)");
    },
    [recordAuth]
  );

  const signOut = useCallback(
    (reason: "manual" | "timeout" = "manual") => {
      if (session) recordAuth(DEMO_USERS[session.role], "sign_out", reason === "timeout" ? "Signed out after inactivity" : "Signed out");
      writeJson(SESSION_KEY, null);
      setSession(null);
      setRealtime("reconnecting");
    },
    [recordAuth, session]
  );


  const setSelectedFacilityId = useCallback((id: string) => {
    writeJson(FACILITY_KEY, id);
    setSelected(id);
  }, []);

  // Mirrors an API call: on success commit the new dataset.
  // Mirrors an API call: on success commit the new dataset. `audit` names the
  // collections whose changes this action must record in the audit chain.
  const mutate = useCallback(
    (
      fn: (d: SeedData, ctx: { actorName: string; actorId: string; now: number; newId: (p: string) => string }) => {
        next: SeedData;
        result: md.MutationResult;
      },
      audit: AuditKey[] = []
    ) => {
      const ctx = {
        actorName: user?.name ?? "System",
        actorId: user?.id ?? "",
        now: Date.now(),
        newId: (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      };
      const prev = rawRef.current;
      const out = fn(prev, ctx);
      let next = out.next;
      if (out.result.ok) {
        if (audit.length && user) {
          const actor = { id: user.id, name: user.name, ip: mockIp(user.id) };
          const at = new Date(ctx.now).toISOString();
          const drafts = audit.flatMap((k) =>
            diffCollection(
              prev[k] as unknown as Parameters<typeof diffCollection>[0],
              next[k] as unknown as Parameters<typeof diffCollection>[1],
              auditSpecs(next)[k],
              actor,
              at
            )
          );
          if (drafts.length) next = { ...next, audit: appendAudit(next.audit, drafts) };
        }
        rawRef.current = next;
        setRaw(next);
        // Durations derive from `now`; refresh it so they reflect the change immediately.
        setNow(ctx.now);
      }
      return out.result;
    },
    [user]
  );

  const saveSettings = useCallback(
    (input: SettingsInput): md.MutationResult => {
      if (user?.role !== "administrator") return { ok: false, error: "Only administrators change settings" };
      return mutate((d, c) => {
        const nextSettings = fromSettingsInput(input);
        const before = flattenSettings(d.settings);
        const after = flattenSettings(nextSettings);
        const changed = Object.keys(after).filter((k) => before[k] !== after[k]);
        if (!changed.length) return { next: d, result: { ok: false, error: "No changes to save" } };
        const draft: AuditDraft = {
          at: new Date(c.now).toISOString(),
          actorId: c.actorId,
          actorName: c.actorName,
          ipAddress: mockIp(c.actorId),
          action: "update",
          entityType: "settings",
          entityId: "system",
          entityLabel: "System settings",
          summary: `Updated settings (${changed.join(", ")})`,
          before: Object.fromEntries(changed.map((k) => [k, before[k]])),
          after: Object.fromEntries(changed.map((k) => [k, after[k]])),
        };
        return { next: { ...d, settings: nextSettings, audit: appendAudit(d.audit, [draft]) }, result: { ok: true, id: "system" } };
      });
    },
    [mutate, user]
  );

  // Login is not clock-in (§10): attendance changes only via explicit actions.
  const performAttendance = useCallback(
    (action: AttendanceAction): md.MutationResult => {
      const techId = user?.technologistId;
      if (!techId) return { ok: false, error: "Only technologists record attendance" };
      return mutate((d, c) => {
        const out = applyAttendance(d, techId, action, c.now, c.newId);
        if (!out.result.ok) return out;
        // Keep the live roster in sync with the punch.
        const st = attendanceStateOf(out.next, techId, c.now);
        const availability = ({ clocked_out: "offline", working: "available", on_lunch: "on_lunch", on_break: "on_break" } as const)[
          st.state
        ];
        const at = new Date(c.now).toISOString();
        const tech = out.next.technologists.find((t) => t.id === techId);
        const verb = { clock_in: "clocked in", clock_out: "clocked out", start_lunch: "started lunch", end_lunch: "ended lunch", start_break: "started a break", end_break: "ended a break" }[action];
        return {
          result: out.result,
          next: {
            ...out.next,
            technologists: out.next.technologists.map((t) =>
              t.id === techId ? { ...t, availability, lastActivityAt: at, shiftStartedAt: st.shift?.clockInAt } : t
            ),
            activity: tech
              ? [
                  { id: c.newId("ev"), kind: "attendance" as const, message: `${tech.firstName} ${tech.lastName} ${verb}`, facilityId: tech.facilityIds[0], at },
                  ...out.next.activity,
                ].slice(0, 50)
              : out.next.activity,
          },
        };
      });
    },
    [mutate, user]
  );

  const requestCorrection = useCallback(
    (input: CorrectionInput): md.MutationResult => {
      const techId = user?.technologistId;
      if (!techId) return { ok: false, error: "Only technologists request their own corrections" };
      return mutate((d, c) => requestCorrectionFn(d, techId, input, techId, c.now, c.newId), ["adjustments"]);
    },
    [mutate, user]
  );

  const reviewCorrection = useCallback(
    (id: string, decision: "approved" | "rejected", note: string): md.MutationResult => {
      if (!user || (user.role !== "supervisor" && user.role !== "administrator")) {
        return { ok: false, error: "Only supervisors and administrators review corrections" };
      }
      return mutate((d, c) => {
        const adj = d.adjustments.find((a) => a.id === id);
        const tech = adj && d.technologists.find((t) => t.id === adj.technologistId);
        // Facility-level isolation: reviewers only act on their own technologists.
        if (!tech || (user.role !== "administrator" && !tech.facilityIds.some((f) => user.facilityIds.includes(f)))) {
          return { next: d, result: { ok: false, error: "Correction not found" } };
        }
        const out = reviewCorrectionFn(d, id, decision, note, user.id, c.now);
        if (!out.result.ok) return out;
        return {
          result: out.result,
          next: {
            ...out.next,
            activity: [
              {
                id: c.newId("ev"),
                kind: "attendance" as const,
                message: `${user.name} ${decision} a time correction for ${tech.firstName} ${tech.lastName}`,
                facilityId: tech.facilityIds[0],
                at: new Date(c.now).toISOString(),
              },
              ...out.next.activity,
            ].slice(0, 50),
          },
        };
      }, ["adjustments"]);
    },
    [mutate, user]
  );

  const actions = useMemo<MasterDataActions>(
    () => ({
      saveFacility: (input, id) => mutate((d, c) => md.saveFacility(d, input, c, id), ["facilities"]),
      setFacilityActive: (id, active) => mutate((d, c) => md.setFacilityActive(d, id, active, c), ["facilities"]),
      saveScanner: (input, id) => mutate((d, c) => md.saveScanner(d, input, c, id), ["scanners"]),
      setScannerActive: (id, active) => mutate((d, c) => md.setScannerActive(d, id, active, c), ["scanners"]),
      saveTechnologist: (input, id) => mutate((d, c) => md.saveTechnologist(d, input, c, id), ["technologists"]),
      saveUser: (input, id) => mutate((d, c) => md.saveUser(d, input, c, id), ["users"]),
      setUserActive: (id, active) => mutate((d, c) => md.setUserActive(d, id, active, c), ["users"]),
      saveKvmEndpoint: (input, id) => mutate((d, c) => md.saveKvmEndpoint(d, input, c, id), ["kvmEndpoints", "scanners"]),
      setKvmEndpointActive: (id, active) => mutate((d, c) => md.setKvmEndpointActive(d, id, active, c), ["kvmEndpoints", "scanners"]),
    }),
    [mutate]
  );

  const sessionActions = useMemo<SessionActions>(() => {
    const deny = (error: string): md.MutationResult => ({ ok: false, error });
    const isManager = user?.role === "administrator" || user?.role === "supervisor";
    // Facility-level isolation (§16): act only on sessions you can see.
    const inScope = (d: SeedData, facilityId: string) =>
      !!user && (user.role === "administrator" || user.facilityIds.includes(facilityId));
    const withSession = (id: string, fn: (d: SeedData, c: ss.SessionCtx) => { next: SeedData; result: md.MutationResult }) =>
      mutate((d, c) => {
        const s = d.sessions.find((x) => x.id === id);
        if (!s || !inScope(d, s.facilityId)) return { next: d, result: { ok: false, error: "Session not found" } };
        return fn(d, c);
      }, ["sessions"]);
    const techId = user?.technologistId ?? "";
    return {
      create: (input) => {
        if (!isManager) return deny("Only supervisors and administrators create sessions");
        return mutate((d, c) => {
          const sc = d.scanners.find((x) => x.id === input.scannerId);
          if (sc && !inScope(d, sc.facilityId)) return { next: d, result: { ok: false, error: "Scanner not found", field: "scannerId" } };
          return ss.createSession(d, input, c);
        }, ["sessions"]);
      },
      assign: (id, tid) => (isManager ? withSession(id, (d, c) => ss.assignSession(d, id, tid, c)) : deny("Not allowed")),
      accept: (id) =>
        techId
          ? withSession(id, (d, c) => {
              const s = d.sessions.find((x) => x.id === id)!;
              if (s.status !== "requested") return { next: d, result: { ok: false, error: "This request was already taken" } };
              return ss.assignSession(d, id, techId, c);
            })
          : deny("Only technologists accept requests"),
      launch: (id) => (techId ? withSession(id, (d, c) => ss.launchSession(d, id, techId, c)) : deny("Only the assigned technologist can launch")),
      start: (id) => (techId ? withSession(id, (d, c) => ss.startScan(d, id, techId, c)) : deny("Not allowed")),
      complete: (id, notes) => (techId ? withSession(id, (d, c) => ss.completeSession(d, id, techId, notes, c)) : deny("Not allowed")),
      cancel: (id, reason) =>
        withSession(id, (d, c) => {
          const s = d.sessions.find((x) => x.id === id)!;
          if (!isManager && s.technologistId !== techId) return { next: d, result: { ok: false, error: "Not allowed" } };
          return ss.cancelSession(d, id, reason, c);
        }),
      fail: (id, reason) =>
        withSession(id, (d, c) => {
          const s = d.sessions.find((x) => x.id === id)!;
          if (!isManager && s.technologistId !== techId) return { next: d, result: { ok: false, error: "Not allowed" } };
          return ss.failSession(d, id, reason, c);
        }),
    };
  }, [mutate, user]);

  const catalog = useMemo<SeedData>(() => {
    const empty: SeedData = {
      facilities: [],
      scanners: [],
      technologists: [],
      users: [],
      sessions: [],
      activity: [],
      alerts: [],
      shifts: [],
      breaks: [],
      adjustments: [],
      kvmEndpoints: [],
      kvmLogs: [],
      audit: [],
      settings: raw.settings,
    };
    if (!user) return empty;
    const facilities = accessibleFacilities(user, raw.facilities);
    const ids = new Set(facilities.map((f) => f.id));
    return {
      facilities,
      scanners: raw.scanners.filter((s) => ids.has(s.facilityId)),
      technologists: raw.technologists.filter((t) => t.facilityIds.some((f) => ids.has(f))),
      users: user.role === "administrator" ? raw.users : [],
      sessions: raw.sessions.filter((s) => ids.has(s.facilityId)),
      activity: raw.activity.filter((a) => !a.facilityId || ids.has(a.facilityId)),
      alerts: raw.alerts.filter((a) => ids.has(a.facilityId)),
      ...kvmFor(raw, new Set(raw.scanners.filter((s) => ids.has(s.facilityId)).map((s) => s.id)), user.role === "administrator"),
      // Audit Logs are an administrator module (§3).
      audit: user.role === "administrator" ? raw.audit : [],
      settings: raw.settings,
      ...attendanceFor(raw, new Set(raw.technologists.filter((t) => t.facilityIds.some((f) => ids.has(f))).map((t) => t.id))),
    };
  }, [raw, user]);

  const facilities = useMemo(() => catalog.facilities.filter((f) => f.active), [catalog]);

  const supervisors = useMemo(
    () =>
      raw.users
        .filter((u) => u.role === "supervisor")
        .map((u) => ({ id: u.id, name: u.name, active: u.active })),
    [raw.users]
  );

  const data = useMemo<SeedData>(() => {
    const scope = scopeFacilityIds(facilities, selectedFacilityId);
    return {
      facilities: facilities.filter((f) => scope.has(f.id)),
      scanners: catalog.scanners.filter((s) => s.active && scope.has(s.facilityId)),
      technologists: catalog.technologists.filter(
        (t) => t.employmentStatus !== "terminated" && t.facilityIds.some((f) => scope.has(f))
      ),
      users: catalog.users,
      sessions: catalog.sessions.filter((s) => scope.has(s.facilityId)),
      activity: catalog.activity.filter((a) => !a.facilityId || scope.has(a.facilityId)),
      alerts: catalog.alerts.filter((a) => scope.has(a.facilityId)),
      ...kvmFor(catalog, new Set(catalog.scanners.filter((s) => scope.has(s.facilityId)).map((s) => s.id)), false),
      audit: catalog.audit,
      settings: catalog.settings,
      ...attendanceFor(
        catalog,
        new Set(catalog.technologists.filter((t) => t.facilityIds.some((f) => scope.has(f))).map((t) => t.id))
      ),
    };
  }, [catalog, facilities, selectedFacilityId]);

  // Scanning hours count sessions at any facility, so use every session of
  // in-scope technologists rather than the facility-scoped list.
  const attendanceData = useMemo<AttendanceData>(() => {
    const techIds = new Set(catalog.technologists.map((t) => t.id));
    return {
      shifts: catalog.shifts,
      breaks: catalog.breaks,
      adjustments: catalog.adjustments,
      sessions: raw.sessions.filter((s) => techIds.has(s.technologistId)),
      policy: raw.settings.breakPolicy,
    };
  }, [catalog, raw.sessions, raw.settings.breakPolicy]);

  const myAttendance = useMemo(
    () => (user?.technologistId ? attendanceStateOf(raw, user.technologistId, now) : null),
    [raw, user, now]
  );

  const value: StoreValue = {
    hydrated,
    user,
    signIn,
    signOut,
    settings: raw.settings,
    saveSettings,
    facilities,
    selectedFacilityId,
    setSelectedFacilityId,
    data,
    catalog,
    supervisors,
    actions,
    sessionActions,
    changedIds,
    realtime,
    lastUpdatedAt,
    now,
    attendance: myAttendance?.state ?? "clocked_out",
    attendanceSince: myAttendance?.since,
    performAttendance,
    attendanceData,
    requestCorrection,
    reviewCorrection,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

/** Endpoints linked to in-scope scanners (admins also see unlinked spares). */
function kvmFor(d: SeedData, scannerIds: Set<string>, includeUnlinked: boolean) {
  const linked = new Set(d.scanners.filter((s) => scannerIds.has(s.id)).map((s) => s.kvmEndpointId));
  const anyLinked = new Set(d.scanners.map((s) => s.kvmEndpointId));
  return {
    kvmEndpoints: d.kvmEndpoints.filter((k) => linked.has(k.id) || (includeUnlinked && !anyLinked.has(k.id))),
    kvmLogs: d.kvmLogs.filter((l) => scannerIds.has(l.scannerId)),
  };
}

function attendanceFor(d: SeedData, techIds: Set<string>) {
  const shifts = d.shifts.filter((s) => techIds.has(s.technologistId));
  const shiftIds = new Set(shifts.map((s) => s.id));
  return {
    shifts,
    breaks: d.breaks.filter((b) => shiftIds.has(b.shiftId)),
    adjustments: d.adjustments.filter((a) => techIds.has(a.technologistId)),
  };
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}
