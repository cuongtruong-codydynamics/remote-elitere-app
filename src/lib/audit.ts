// Tamper-evident audit trail (§12 AuditLogs, §16). Entries are append-only
// and hash-chained. In production the API computes SHA-256 server-side and
// stores the chain in Azure SQL; this client mock uses a 64-bit FNV-1a so it
// stays synchronous — good enough to demonstrate the verification UX.
import type { AuditAction, AuditEntityType, AuditEntry } from "./types";

export const GENESIS_HASH = "0".repeat(16);

function fnv1a32(input: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Two independently seeded 32-bit FNV-1a passes → 16 hex chars. (The project
 * targets ES2017, so no BigInt; this is a mock — the API uses SHA-256.)
 */
export function fnv1a64(input: string): string {
  const a = fnv1a32(input, 0x811c9dc5);
  const b = fnv1a32(input, 0x01000193 ^ 0x5bd1e995);
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}

/** Stable JSON (sorted keys) so hashing doesn't depend on key order. */
export function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonical(obj[k])}`)
    .join(",")}}`;
}

type Body = Omit<AuditEntry, "hash">;

export function hashEntry(e: Body): string {
  return fnv1a64(canonical(e));
}

export type AuditDraft = Omit<AuditEntry, "id" | "seq" | "prevHash" | "hash">;

/** Appends drafts to the chain (entries are stored newest-first). */
export function appendAudit(log: AuditEntry[], drafts: AuditDraft[]): AuditEntry[] {
  let out = log;
  for (const d of drafts) {
    const last = out[0];
    const seq = (last?.seq ?? 0) + 1;
    const body: Body = { ...d, id: `au-${seq}`, seq, prevHash: last?.hash ?? GENESIS_HASH };
    out = [{ ...body, hash: hashEntry(body) }, ...out];
  }
  return out;
}

export type ChainResult = { ok: true; count: number } | { ok: false; count: number; brokenSeq: number; reason: string };

/** Recomputes every hash and link, oldest first. */
export function verifyChain(log: AuditEntry[]): ChainResult {
  const asc = [...log].sort((a, b) => a.seq - b.seq);
  let prev = GENESIS_HASH;
  for (let i = 0; i < asc.length; i++) {
    const e = asc[i];
    if (e.seq !== i + 1) return { ok: false, count: asc.length, brokenSeq: e.seq, reason: "Sequence gap — a record is missing" };
    if (e.prevHash !== prev) return { ok: false, count: asc.length, brokenSeq: e.seq, reason: "Link to previous record doesn't match" };
    const { hash, ...body } = e;
    if (hashEntry(body) !== hash) return { ok: false, count: asc.length, brokenSeq: e.seq, reason: "Record content was altered" };
    prev = hash;
  }
  return { ok: true, count: asc.length };
}

// ── Automatic diffs ─────────────────────────────────────────────────────────

/** Fields that change as a side effect of live operations, not admin intent. */
const NOISE = new Set([
  "lastConnectionAt",
  "lastActivityAt",
  "shiftStartedAt",
  "availability",
  "modifiedAt",
  "updatedAt",
  "registeredAt",
  "createdAt",
  "connectionStatus",
]);

type Rec = { id: string } & Record<string, unknown>;

export interface DiffSpec {
  entityType: AuditEntityType;
  label: (r: Rec) => string;
  /**
   * Map a change to a specific action (e.g. active → deactivate). Return
   * undefined for the default (create/update) or null to skip — routine
   * operational transitions aren't audit events.
   */
  action?: (before: Rec | undefined, after: Rec) => AuditAction | null | undefined;
  /** Extra fields to ignore for this entity. */
  ignore?: string[];
  /** Omit sensitive values from before/after. */
  redact?: string[];
}

export function diffCollection(
  before: Rec[],
  after: Rec[],
  spec: DiffSpec,
  actor: { id: string; name: string; ip: string },
  at: string
): AuditDraft[] {
  const drafts: AuditDraft[] = [];
  const prevById = new Map(before.map((r) => [r.id, r]));
  const ignore = new Set([...NOISE, ...(spec.ignore ?? [])]);
  const clean = (r: Record<string, unknown>) => {
    const o: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(r)) if (!spec.redact?.includes(k)) o[k] = v;
    return o;
  };
  for (const r of after) {
    const p = prevById.get(r.id);
    if (p === r) continue;
    if (!p) {
      const mapped = spec.action?.(undefined, r);
      if (mapped === null) continue;
      const action = mapped ?? "create";
      drafts.push({
        at,
        actorId: actor.id,
        actorName: actor.name,
        ipAddress: actor.ip,
        action,
        entityType: spec.entityType,
        entityId: r.id,
        entityLabel: spec.label(r),
        summary: `${verb(action)} ${noun(spec.entityType)} ${spec.label(r)}`,
        after: clean(pickChanged({}, r, ignore, true)),
      });
      continue;
    }
    const changed = Object.keys({ ...p, ...r }).filter((k) => !ignore.has(k) && canonical(p[k]) !== canonical(r[k]));
    if (changed.length === 0) continue;
    const mapped = spec.action?.(p, r);
    if (mapped === null) continue;
    const action = mapped ?? "update";
    drafts.push({
      at,
      actorId: actor.id,
      actorName: actor.name,
      ipAddress: actor.ip,
      action,
      entityType: spec.entityType,
      entityId: r.id,
      entityLabel: spec.label(r),
      summary: `${verb(action)} ${noun(spec.entityType)} ${spec.label(r)} (${changed.join(", ")})`,
      before: clean(Object.fromEntries(changed.map((k) => [k, p[k]]))),
      after: clean(Object.fromEntries(changed.map((k) => [k, r[k]]))),
    });
  }
  return drafts;
}

function pickChanged(_p: Record<string, unknown>, r: Record<string, unknown>, ignore: Set<string>, all: boolean) {
  return Object.fromEntries(Object.entries(r).filter(([k]) => all && !ignore.has(k)));
}

export const ACTION_LABEL: Record<AuditAction, string> = {
  create: "Created",
  update: "Updated",
  deactivate: "Deactivated",
  reactivate: "Reactivated",
  approve: "Approved",
  reject: "Rejected",
  request: "Requested",
  assign: "Assigned",
  launch: "Launched remote session for",
  cancel: "Cancelled",
  fail: "Closed as failed",
  sign_in: "Signed in",
  sign_out: "Signed out",
};

export const ENTITY_LABEL: Record<AuditEntityType, string> = {
  facility: "facility",
  scanner: "scanner",
  technologist: "technologist",
  user: "user",
  kvm_endpoint: "KVM endpoint",
  time_adjustment: "time correction",
  session: "session",
  settings: "settings",
  auth: "session",
};

const verb = (a: AuditAction) => ACTION_LABEL[a];
const noun = (t: AuditEntityType) => ENTITY_LABEL[t];

/** Deterministic private IP per user for the mock (real one comes from the API). */
export function mockIp(userId: string): string {
  const n = Number.parseInt(fnv1a64(userId).slice(0, 4), 16);
  return `10.20.${(n >> 8) & 255}.${n & 255}`;
}
