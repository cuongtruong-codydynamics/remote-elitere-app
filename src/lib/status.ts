import type {
  AdjustmentStatus,
  AttendanceAction,
  AttendanceState,
  ConnectionStatus,
  EmploymentStatus,
  ScannerOperationalStatus,
  SessionStatus,
  TechnologistAvailability,
} from "./types";

/**
 * Single source of truth for status color semantics (§14):
 * success = online/available, danger = disconnected, warning = breaks/warnings,
 * info = active sessions, neutral = unknown/inactive.
 */
export type StatusTone = "success" | "danger" | "warning" | "info" | "neutral";

interface StatusMeta {
  label: string;
  tone: StatusTone;
  /** Pulse the dot — reserved for "live" states to keep motion minimal. */
  live?: boolean;
}

export const SCANNER_STATUS: Record<ScannerOperationalStatus, StatusMeta> = {
  available: { label: "Available", tone: "success" },
  in_use: { label: "In Use", tone: "info", live: true },
  offline: { label: "Offline", tone: "danger" },
  maintenance: { label: "Maintenance", tone: "warning" },
  unavailable: { label: "Unavailable", tone: "neutral" },
  unknown: { label: "Unknown", tone: "neutral" },
};

export const CONNECTION_STATUS: Record<ConnectionStatus, StatusMeta> = {
  online: { label: "Online", tone: "success" },
  degraded: { label: "Degraded", tone: "warning" },
  disconnected: { label: "Disconnected", tone: "danger" },
  unknown: { label: "Unknown", tone: "neutral" },
};

export const TECH_AVAILABILITY: Record<TechnologistAvailability, StatusMeta> = {
  available: { label: "Available", tone: "success" },
  in_session: { label: "In Session", tone: "info", live: true },
  on_lunch: { label: "On Lunch", tone: "warning" },
  on_break: { label: "On Break", tone: "warning" },
  offline: { label: "Offline", tone: "neutral" },
  unavailable: { label: "Unavailable", tone: "neutral" },
  unknown: { label: "Unknown", tone: "neutral" },
};

export const SESSION_STATUS: Record<SessionStatus, StatusMeta> = {
  requested: { label: "Requested", tone: "warning" },
  assigned: { label: "Assigned", tone: "warning" },
  connected: { label: "Connected", tone: "info" },
  in_progress: { label: "In Progress", tone: "info", live: true },
  completed: { label: "Completed", tone: "success" },
  disconnected: { label: "Disconnected", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  failed: { label: "Failed", tone: "danger" },
};

export const ACTIVE_SESSION_STATUSES: readonly SessionStatus[] = [
  "connected",
  "in_progress",
];

export const ATTENDANCE_STATE: Record<AttendanceState, StatusMeta> = {
  clocked_out: { label: "Clocked out", tone: "neutral" },
  working: { label: "Working", tone: "success", live: true },
  on_lunch: { label: "On lunch", tone: "warning" },
  on_break: { label: "On break", tone: "warning" },
};

export const ATTENDANCE_ACTION_LABEL: Record<AttendanceAction, string> = {
  clock_in: "Clock in",
  clock_out: "Clock out",
  start_lunch: "Start lunch",
  end_lunch: "End lunch",
  start_break: "Start break",
  end_break: "End break",
};

/**
 * Valid attendance actions for a given state. The UI only offers these;
 * the API enforces the same rules server-side (no overlapping breaks).
 */
export function allowedAttendanceActions(state: AttendanceState): AttendanceAction[] {
  switch (state) {
    case "clocked_out":
      return ["clock_in"];
    case "working":
      return ["start_lunch", "start_break", "clock_out"];
    case "on_lunch":
      return ["end_lunch"];
    case "on_break":
      return ["end_break"];
  }
}

export function nextAttendanceState(
  state: AttendanceState,
  action: AttendanceAction
): AttendanceState {
  if (!allowedAttendanceActions(state).includes(action)) {
    throw new Error(`Invalid attendance action "${action}" from "${state}"`);
  }
  switch (action) {
    case "clock_in":
    case "end_lunch":
    case "end_break":
      return "working";
    case "start_lunch":
      return "on_lunch";
    case "start_break":
      return "on_break";
    case "clock_out":
      return "clocked_out";
  }
}

/** Soft-delete state for master records (§12). */
export const RECORD_STATUS = {
  active: { label: "Active", tone: "success" },
  inactive: { label: "Inactive", tone: "neutral" },
} as const satisfies Record<string, StatusMeta>;

export const recordStatus = (active: boolean) => (active ? RECORD_STATUS.active : RECORD_STATUS.inactive);

export const EMPLOYMENT_STATUS: Record<EmploymentStatus, StatusMeta> = {
  active: { label: "Active", tone: "success" },
  on_leave: { label: "On leave", tone: "warning" },
  terminated: { label: "Terminated", tone: "neutral" },
};

export const ADJUSTMENT_STATUS: Record<AdjustmentStatus, StatusMeta> = {
  pending: { label: "Pending review", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
};
