// Pure master-data mutations over the mock dataset. Each mirrors a future API
// call (POST/PUT /api/facilities, /api/scanners, ...) including its
// server-side conflict checks, so the UI can show the same errors.
import type { SeedData } from "./mock-data";
import type { FacilityInput, KvmEndpointInput, ScannerInput, TechnologistInput, UserInput } from "./schemas";
import { ACTIVE_SESSION_STATUSES } from "./status";
import type { ActivityEvent, Facility, KvmEndpoint, ManagedUser, Scanner, Technologist } from "./types";

export type MutationResult =
  | { ok: true; id: string }
  | { ok: false; error: string; field?: string };

interface Ctx {
  actorName: string;
  now: number;
  newId: (prefix: string) => string;
}

type Outcome = { next: SeedData; result: MutationResult };

const fail = (prev: SeedData, error: string, field?: string): Outcome => ({
  next: prev,
  result: { ok: false, error, field },
});

function logAdmin(data: SeedData, ctx: Ctx, message: string, facilityId?: string): ActivityEvent[] {
  return [
    { id: ctx.newId("ev"), kind: "admin" as const, message: `${ctx.actorName} ${message}`, facilityId, at: new Date(ctx.now).toISOString() },
    ...data.activity,
  ].slice(0, 50);
}

const norm = (s: string) => s.trim().toLowerCase();

// ── Facilities ──────────────────────────────────────────────────────────────

export function saveFacility(data: SeedData, input: FacilityInput, ctx: Ctx, id?: string): Outcome {
  const dup = data.facilities.find((f) => f.id !== id && norm(f.name) === norm(input.name));
  if (dup) return fail(data, "A facility with this name already exists", "name");

  const updatedAt = new Date(ctx.now).toISOString();
  if (id) {
    const existing = data.facilities.find((f) => f.id === id);
    if (!existing) return fail(data, "Facility not found");
    const facilities = data.facilities.map((f) => (f.id === id ? { ...f, ...input, updatedAt } : f));
    return {
      next: { ...data, facilities, activity: logAdmin(data, ctx, `updated facility ${input.name}`, id) },
      result: { ok: true, id },
    };
  }
  const created: Facility = { id: ctx.newId("f"), ...input, active: true, updatedAt };
  return {
    next: {
      ...data,
      facilities: [...data.facilities, created],
      activity: logAdmin(data, ctx, `created facility ${input.name}`, created.id),
    },
    result: { ok: true, id: created.id },
  };
}

/** Work that blocks deactivating a facility: in-flight sessions. */
export function facilityDeactivationBlockers(data: SeedData, facilityId: string) {
  const activeSessions = data.sessions.filter(
    (s) => s.facilityId === facilityId && ACTIVE_SESSION_STATUSES.includes(s.status)
  );
  const scannersInUse = data.scanners.filter((s) => s.facilityId === facilityId && s.operationalStatus === "in_use");
  return { activeSessions, scannersInUse };
}

export function setFacilityActive(data: SeedData, id: string, active: boolean, ctx: Ctx): Outcome {
  const f = data.facilities.find((x) => x.id === id);
  if (!f) return fail(data, "Facility not found");
  if (!active && facilityDeactivationBlockers(data, id).activeSessions.length > 0) {
    return fail(data, "End active scanning sessions before deactivating this facility");
  }
  const updatedAt = new Date(ctx.now).toISOString();
  return {
    next: {
      ...data,
      facilities: data.facilities.map((x) => (x.id === id ? { ...x, active, updatedAt } : x)),
      activity: logAdmin(data, ctx, `${active ? "reactivated" : "deactivated"} facility ${f.name}`, id),
    },
    result: { ok: true, id },
  };
}

// ── Scanners ────────────────────────────────────────────────────────────────

export function saveScanner(data: SeedData, input: ScannerInput, ctx: Ctx, id?: string): Outcome {
  if (data.scanners.some((s) => s.id !== id && norm(s.serialNumber) === norm(input.serialNumber))) {
    return fail(data, "Serial number is already registered", "serialNumber");
  }
  if (input.kvmEndpointId) {
    if (!data.kvmEndpoints.some((k) => k.id === input.kvmEndpointId && k.active)) {
      return fail(data, "Select an active KVM endpoint", "kvmEndpointId");
    }
    const holder = data.scanners.find((s) => s.id !== id && s.active && s.kvmEndpointId === input.kvmEndpointId);
    if (holder) return fail(data, `This KVM endpoint is already linked to ${holder.name}`, "kvmEndpointId");
  }
  if (!data.facilities.some((f) => f.id === input.facilityId && f.active)) {
    return fail(data, "Select an active facility", "facilityId");
  }

  if (id) {
    const existing = data.scanners.find((s) => s.id === id);
    if (!existing) return fail(data, "Scanner not found");
    const busy = data.sessions.some((s) => s.scannerId === id && ACTIVE_SESSION_STATUSES.includes(s.status));
    if (busy && existing.facilityId !== input.facilityId) {
      return fail(data, "Can't move a scanner with an active session", "facilityId");
    }
    const scanners = data.scanners.map((s) =>
      s.id === id
        ? {
            ...s,
            ...input,
            // No endpoint → nothing to monitor.
            connectionStatus: input.kvmEndpointId ? s.connectionStatus : ("unknown" as const),
          }
        : s
    );
    return {
      next: { ...data, scanners, activity: logAdmin(data, ctx, `updated scanner ${input.name}`, input.facilityId) },
      result: { ok: true, id },
    };
  }
  const created: Scanner = {
    id: ctx.newId("s"),
    ...input,
    connectionStatus: "unknown",
    lastConnectionAt: new Date(ctx.now).toISOString(),
    active: true,
  };
  return {
    next: {
      ...data,
      scanners: [...data.scanners, created],
      activity: logAdmin(data, ctx, `registered scanner ${input.name}`, input.facilityId),
    },
    result: { ok: true, id: created.id },
  };
}

export function setScannerActive(data: SeedData, id: string, active: boolean, ctx: Ctx): Outcome {
  const s = data.scanners.find((x) => x.id === id);
  if (!s) return fail(data, "Scanner not found");
  if (!active && data.sessions.some((x) => x.scannerId === id && ACTIVE_SESSION_STATUSES.includes(x.status))) {
    return fail(data, "End the active session on this scanner first");
  }
  if (active && s.kvmEndpointId && data.scanners.some((x) => x.id !== id && x.active && x.kvmEndpointId === s.kvmEndpointId)) {
    return fail(data, "Its KVM endpoint is now linked to another scanner — edit the scanner first");
  }
  return {
    next: {
      ...data,
      scanners: data.scanners.map((x) =>
        x.id === id ? { ...x, active, operationalStatus: active ? x.operationalStatus : "unavailable" } : x
      ),
      activity: logAdmin(data, ctx, `${active ? "reactivated" : "deactivated"} scanner ${s.name}`, s.facilityId),
    },
    result: { ok: true, id },
  };
}

// ── Technologists ───────────────────────────────────────────────────────────

export function saveTechnologist(data: SeedData, input: TechnologistInput, ctx: Ctx, id?: string): Outcome {
  if (data.technologists.some((t) => t.id !== id && norm(t.employeeId) === norm(input.employeeId))) {
    return fail(data, "Employee ID is already in use", "employeeId");
  }
  if (data.technologists.some((t) => t.id !== id && norm(t.email) === norm(input.email))) {
    return fail(data, "Email is already in use", "email");
  }
  const name = `${input.firstName} ${input.lastName}`;
  if (id) {
    const existing = data.technologists.find((t) => t.id === id);
    if (!existing) return fail(data, "Technologist not found");
    const technologists = data.technologists.map((t) =>
      t.id === id
        ? {
            ...t,
            ...input,
            // Leaving employment takes them out of the live roster.
            availability: input.employmentStatus === "active" ? t.availability : ("unavailable" as const),
          }
        : t
    );
    return {
      next: { ...data, technologists, activity: logAdmin(data, ctx, `updated technologist ${name}`, input.facilityIds[0]) },
      result: { ok: true, id },
    };
  }
  const created: Technologist = {
    id: ctx.newId("t"),
    ...input,
    availability: "offline",
    lastActivityAt: new Date(ctx.now).toISOString(),
  };
  return {
    next: {
      ...data,
      technologists: [...data.technologists, created],
      activity: logAdmin(data, ctx, `added technologist ${name}`, input.facilityIds[0]),
    },
    result: { ok: true, id: created.id },
  };
}

// ── Users ───────────────────────────────────────────────────────────────────

export function saveUser(data: SeedData, input: UserInput, ctx: Ctx & { actorId: string }, id?: string): Outcome {
  if (data.users.some((u) => u.id !== id && norm(u.email) === norm(input.email))) {
    return fail(data, "A user with this email already exists", "email");
  }
  const facilityIds = input.role === "administrator" ? [] : input.facilityIds;
  if (id) {
    const existing = data.users.find((u) => u.id === id);
    if (!existing) return fail(data, "User not found");
    if (id === ctx.actorId && input.role !== existing.role) {
      return fail(data, "You can't change your own role", "role");
    }
    const users = data.users.map((u) => (u.id === id ? { ...u, ...input, facilityIds } : u));
    return {
      next: { ...data, users, activity: logAdmin(data, ctx, `updated access for ${input.name}`) },
      result: { ok: true, id },
    };
  }
  const created: ManagedUser = { id: ctx.newId("u"), ...input, facilityIds, active: true, mfaEnrolled: false };
  return {
    next: { ...data, users: [...data.users, created], activity: logAdmin(data, ctx, `invited user ${input.name}`) },
    result: { ok: true, id: created.id },
  };
}

export function setUserActive(data: SeedData, id: string, active: boolean, ctx: Ctx & { actorId: string }): Outcome {
  const u = data.users.find((x) => x.id === id);
  if (!u) return fail(data, "User not found");
  if (id === ctx.actorId) return fail(data, "You can't deactivate your own account");
  if (!active && u.role === "administrator" && data.users.filter((x) => x.role === "administrator" && x.active).length <= 1) {
    return fail(data, "At least one active administrator is required");
  }
  return {
    next: {
      ...data,
      users: data.users.map((x) => (x.id === id ? { ...x, active } : x)),
      activity: logAdmin(data, ctx, `${active ? "reactivated" : "deactivated"} user ${u.name}`),
    },
    result: { ok: true, id },
  };
}

// ── KVM endpoints (§8) ──────────────────────────────────────────────────────

export function saveKvmEndpoint(data: SeedData, input: KvmEndpointInput, ctx: Ctx, id?: string): Outcome {
  if (data.kvmEndpoints.some((k) => k.id !== id && norm(k.label) === norm(input.label))) {
    return fail(data, "An endpoint with this label already exists", "label");
  }
  const target = input.scannerId ? data.scanners.find((s) => s.id === input.scannerId) : undefined;
  if (input.scannerId && (!target || !target.active)) return fail(data, "Select an active scanner", "scannerId");
  if (target && target.kvmEndpointId && target.kvmEndpointId !== id) {
    return fail(data, `${target.name} already has an endpoint — edit the scanner to change it`, "scannerId");
  }
  const { scannerId: _ignored, ...fields } = input;
  void _ignored;
  let endpointId = id;
  let kvmEndpoints: KvmEndpoint[];
  if (id) {
    if (!data.kvmEndpoints.some((k) => k.id === id)) return fail(data, "Endpoint not found");
    kvmEndpoints = data.kvmEndpoints.map((k) => (k.id === id ? { ...k, ...fields } : k));
  } else {
    endpointId = ctx.newId("k");
    kvmEndpoints = [
      ...data.kvmEndpoints,
      { id: endpointId, ...fields, active: true, registeredAt: new Date(ctx.now).toISOString() },
    ];
  }
  const scanners = target
    ? data.scanners.map((s) => (s.id === target.id ? { ...s, kvmEndpointId: endpointId!, connectionStatus: "unknown" as const } : s))
    : data.scanners;
  return {
    next: {
      ...data,
      kvmEndpoints,
      scanners,
      activity: logAdmin(
        data,
        ctx,
        `${id ? "updated" : "registered"} KVM endpoint ${input.label}${target ? ` for ${target.name}` : ""}`,
        target?.facilityId
      ),
    },
    result: { ok: true, id: endpointId! },
  };
}

export function setKvmEndpointActive(data: SeedData, id: string, active: boolean, ctx: Ctx): Outcome {
  const k = data.kvmEndpoints.find((x) => x.id === id);
  if (!k) return fail(data, "Endpoint not found");
  const linked = data.scanners.find((s) => s.kvmEndpointId === id);
  if (!active && linked) {
    const busy = data.sessions.some(
      (s) => s.kvmEndpointId === id && !s.endedAt && ["requested", "assigned", "connected", "in_progress", "disconnected"].includes(s.status)
    );
    if (busy) return fail(data, `A session on ${linked.name} is still open — finish it first`);
  }
  return {
    next: {
      ...data,
      kvmEndpoints: data.kvmEndpoints.map((x) => (x.id === id ? { ...x, active } : x)),
      // A deactivated endpoint is unlinked so the scanner shows "Not linked".
      scanners:
        !active && linked
          ? data.scanners.map((s) => (s.id === linked.id ? { ...s, kvmEndpointId: "", connectionStatus: "unknown" as const } : s))
          : data.scanners,
      activity: logAdmin(data, ctx, `${active ? "reactivated" : "deactivated"} KVM endpoint ${k.label}`, linked?.facilityId),
    },
    result: { ok: true, id },
  };
}
