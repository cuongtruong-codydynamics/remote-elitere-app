// Domain types mirror the RemoteScan MVP data model (Technical Guide §6–§12).
// IDs are strings on the client; the API uses BIGINT and serializes them.

export type Role = "administrator" | "supervisor" | "technologist" | "facility_user";

export type Modality = "MRI" | "CT";

export type ScannerOperationalStatus =
  | "available"
  | "in_use"
  | "offline"
  | "maintenance"
  | "unavailable"
  | "unknown";

export type ConnectionStatus = "online" | "degraded" | "disconnected" | "unknown";

export type TechnologistAvailability =
  | "offline"
  | "available"
  | "in_session"
  | "on_lunch"
  | "on_break"
  | "unavailable"
  | "unknown";

export type SessionStatus =
  | "requested"
  | "assigned"
  | "connected"
  | "in_progress"
  | "completed"
  | "disconnected"
  | "cancelled"
  | "failed";

export interface AppUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Facilities this user may see. Empty for administrators = all. */
  facilityIds: string[];
  /** Set when the user is a technologist. */
  technologistId?: string;
  timeZone: string;
}

/** A row in User Management (§3, §16). */
export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  facilityIds: string[];
  active: boolean;
  mfaEnrolled: boolean;
  lastLoginAt?: string;
}

export interface Facility {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  timeZone: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  active: boolean;
  updatedAt: string;
}

export interface Scanner {
  id: string;
  facilityId: string;
  name: string;
  modality: Modality;
  manufacturer: string;
  model: string;
  serialNumber: string;
  softwareVersion: string;
  /** Empty when no KVM endpoint is associated yet. */
  kvmEndpointId: string;
  connectionStatus: ConnectionStatus;
  operationalStatus: ScannerOperationalStatus;
  lastConnectionAt: string;
  active: boolean;
}

/**
 * A registered KVM endpoint (§8). Only the vendor-independent metadata lives
 * here — credentials and secrets stay in Azure Key Vault, never in the app DB.
 */
export interface KvmEndpoint {
  id: string;
  label: string;
  /** Vendor adapters are added only after official API approval (§8). */
  provider: "Mock";
  supportsPreview: boolean;
  active: boolean;
  notes: string;
  registeredAt: string;
}

export type KvmLogEvent =
  | "connected"
  | "degraded"
  | "recovered"
  | "interrupted"
  | "error"
  | "session_launched"
  | "session_ended";

/** KvmConnectionLogs (§12): connection history, interruptions and errors. */
export interface KvmConnectionLog {
  id: string;
  endpointId: string;
  scannerId: string;
  sessionId?: string;
  technologistId?: string;
  event: KvmLogEvent;
  detail: string;
  at: string;
}

export type EmploymentStatus = "active" | "on_leave" | "terminated";

export interface Technologist {
  id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  modality: Modality;
  certification: string;
  licenseNumber: string;
  licenseState: string;
  /** YYYY-MM-DD */
  licenseExpiresOn: string;
  supervisorId: string;
  employmentStatus: EmploymentStatus;
  facilityIds: string[];
  availability: TechnologistAvailability;
  lastActivityAt: string;
  /** Shift start today (UTC ISO), if clocked in. */
  shiftStartedAt?: string;
}

/**
 * ScanningSessions (§11). Operational metadata only — never patient
 * information or DICOM data.
 */
export interface ScanSession {
  id: string;
  facilityId: string;
  scannerId: string;
  kvmEndpointId: string;
  /** Empty while the request is unassigned. */
  technologistId: string;
  /** Returned by the KVM provider when the vendor session is created. */
  vendorSessionRef?: string;
  status: SessionStatus;
  connectionStatus: ConnectionStatus;
  /** Request time until connected; then the connection start. */
  startedAt: string;
  endedAt?: string;
  completionNotes?: string;
  requestedBy: string;
  createdAt: string;
  modifiedAt: string;
}

export type ActivityKind = "session" | "attendance" | "connection" | "admin";

export interface ActivityEvent {
  id: string;
  kind: ActivityKind;
  message: string;
  facilityId?: string;
  at: string;
}

export type AlertSeverity = "critical" | "warning" | "info";

export interface ConnectionAlert {
  id: string;
  severity: AlertSeverity;
  scannerId: string;
  facilityId: string;
  message: string;
  at: string;
}

/** Attendance state for the signed-in technologist (§10). */
export type AttendanceState = "clocked_out" | "working" | "on_lunch" | "on_break";

export type AttendanceAction =
  | "clock_in"
  | "clock_out"
  | "start_lunch"
  | "end_lunch"
  | "start_break"
  | "end_break";

export type RealtimeStatus = "live" | "reconnecting" | "offline";

// ── Attendance (§10, §12: WorkShifts, WorkBreaks, TimeAdjustments) ──────────
// Original records are never edited. Corrections live in TimeAdjustment and,
// once approved, override the effective time while the original is preserved.

export interface WorkShift {
  id: string;
  technologistId: string;
  /** Server-generated UTC timestamps. */
  clockInAt: string;
  clockOutAt?: string;
}

export type BreakKind = "lunch" | "break";

export interface WorkBreak {
  id: string;
  shiftId: string;
  kind: BreakKind;
  startAt: string;
  endAt?: string;
}

/** Which recorded timestamp a correction targets. */
export type AdjustmentTarget = "clock_in" | "clock_out" | "break_start" | "break_end";

export type AdjustmentStatus = "pending" | "approved" | "rejected";

export interface TimeAdjustment {
  id: string;
  technologistId: string;
  shiftId: string;
  /** Set for break_start / break_end. */
  breakId?: string;
  target: AdjustmentTarget;
  /** Effective value when requested (undefined = missing punch). */
  originalAt?: string;
  proposedAt: string;
  reason: string;
  status: AdjustmentStatus;
  requestedBy: string;
  requestedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
}

export interface BreakPolicy {
  lunchPaid: boolean;
  /** Paid minutes per short break; time beyond is unpaid. */
  paidBreakMinutes: number;
}

// ── Audit (§12 AuditLogs, §16 tamper-evident) ───────────────────────────────

export type AuditEntityType =
  | "facility"
  | "scanner"
  | "technologist"
  | "user"
  | "kvm_endpoint"
  | "time_adjustment"
  | "session"
  | "settings"
  | "auth";

export type AuditAction =
  | "create"
  | "update"
  | "deactivate"
  | "reactivate"
  | "approve"
  | "reject"
  | "request"
  | "assign"
  | "launch"
  | "cancel"
  | "fail"
  | "sign_in"
  | "sign_out";

/**
 * Append-only, hash-chained audit record. Each entry's hash covers its own
 * content plus the previous hash, so any edit or deletion breaks the chain.
 */
export interface AuditEntry {
  id: string;
  seq: number;
  at: string;
  actorId: string;
  actorName: string;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string;
  entityLabel: string;
  summary: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  ipAddress: string;
  prevHash: string;
  hash: string;
}

// ── SystemSettings (§12) ────────────────────────────────────────────────────

export interface SystemSettings {
  breakPolicy: BreakPolicy;
  /** Lunches longer than this are flagged on timesheets. */
  longLunchMinutes: number;
  /** Default zone for new facilities. */
  defaultTimeZone: string;
  /** Staffed window used as the utilization denominator. */
  operatingHoursPerDay: number;
  notifications: {
    /** Always on — a dropped KVM link during an exam is never silenced. */
    kvmDisconnect: true;
    kvmDegraded: boolean;
    correctionReminderHours: number;
  };
  security: {
    sessionTimeoutMinutes: number;
    /** Enforced by Microsoft Entra; shown read-only. */
    mfaRequired: true;
  };
}
