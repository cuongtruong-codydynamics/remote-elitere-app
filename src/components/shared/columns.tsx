"use client";

import { RelativeTime } from "@/components/layout/RelativeTime";
import type { Column } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/status/StatusBadge";
import { formatDuration } from "@/lib/dashboard";
import { daysUntil, formatDateOnly, formatDateTime } from "@/lib/format";
import {
  CONNECTION_STATUS,
  EMPLOYMENT_STATUS,
  SCANNER_STATUS,
  SESSION_STATUS,
  TECH_AVAILABILITY,
  recordStatus,
} from "@/lib/status";
import type { ScanSession, Scanner, Technologist } from "@/lib/types";
import { cn } from "@/lib/utils";

// Column sets shared by the dashboard, list pages and facility detail tabs.
// Callers pick columns by key so each view shows only what it needs.

export function ModalityTag({ modality }: { modality: string }) {
  return <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold">{modality}</span>;
}

export function pick<T>(cols: Column<T>[], keys: string[]): Column<T>[] {
  return keys.map((k) => {
    const c = cols.find((x) => x.key === k);
    if (!c) throw new Error(`Unknown column "${k}"`);
    return c;
  });
}

export function scannerColumns(ctx: {
  facilityName: (id: string) => string;
  endpointLabel: (id: string) => string;
  now: number;
}): Column<Scanner>[] {
  return [
    {
      key: "name",
      header: "Scanner",
      sortValue: (s) => s.name,
      cell: (s) => (
        <div className="min-w-0">
          <p className="font-medium">{s.name}</p>
          <p className="text-xs text-muted-foreground">
            {s.manufacturer} {s.model}
          </p>
        </div>
      ),
    },
    {
      key: "facility",
      header: "Facility",
      sortValue: (s) => ctx.facilityName(s.facilityId),
      cell: (s) => <span className="text-muted-foreground">{ctx.facilityName(s.facilityId)}</span>,
      className: "hidden lg:table-cell",
    },
    {
      key: "modality",
      header: "Modality",
      sortValue: (s) => s.modality,
      cell: (s) => <ModalityTag modality={s.modality} />,
      className: "hidden sm:table-cell",
    },
    {
      key: "serial",
      header: "Serial / SW",
      sortValue: (s) => s.serialNumber,
      cell: (s) => (
        <div className="font-mono text-xs">
          <p>{s.serialNumber}</p>
          <p className="text-muted-foreground">{s.softwareVersion}</p>
        </div>
      ),
      className: "hidden xl:table-cell",
    },
    {
      key: "kvm",
      header: "KVM",
      sortValue: (s) => CONNECTION_STATUS[s.connectionStatus].label,
      cell: (s) =>
        s.kvmEndpointId ? (
          <div className="flex flex-col items-start gap-0.5">
            <StatusBadge meta={CONNECTION_STATUS[s.connectionStatus]} />
            <span className="pl-1 font-mono text-[10px] text-muted-foreground">
              {ctx.endpointLabel(s.kvmEndpointId)}
            </span>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">Not linked</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (s) => SCANNER_STATUS[s.operationalStatus].label,
      cell: (s) => <StatusBadge meta={SCANNER_STATUS[s.operationalStatus]} />,
    },
    {
      key: "active",
      header: "Record",
      sortValue: (s) => (s.active ? 0 : 1),
      cell: (s) => <StatusBadge meta={recordStatus(s.active)} />,
      className: "hidden md:table-cell",
    },
    {
      key: "last",
      header: "Last connection",
      sortValue: (s) => -Date.parse(s.lastConnectionAt),
      cell: (s) => (
        <span className="text-xs text-muted-foreground">
          <RelativeTime iso={s.lastConnectionAt} now={ctx.now} />
        </span>
      ),
      className: "hidden 2xl:table-cell text-right",
    },
  ];
}

export function technologistColumns(ctx: {
  facilityName: (id: string) => string;
  supervisorName: (id: string) => string;
  now: number;
}): Column<Technologist>[] {
  return [
    {
      key: "name",
      header: "Technologist",
      sortValue: (t) => `${t.lastName} ${t.firstName}`,
      cell: (t) => (
        <div className="flex items-center gap-2.5">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-accent text-[11px] font-semibold text-accent-foreground">
            {t.firstName[0]}
            {t.lastName[0]}
          </span>
          <div className="min-w-0">
            <p className="font-medium">
              {t.firstName} {t.lastName}
            </p>
            <p className="max-w-40 truncate text-xs text-muted-foreground sm:max-w-72">
              {t.facilityIds.map(ctx.facilityName).filter(Boolean).join(", ") || "—"}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "employeeId",
      header: "Employee ID",
      sortValue: (t) => t.employeeId,
      cell: (t) => <span className="font-mono text-xs">{t.employeeId}</span>,
      className: "hidden lg:table-cell",
    },
    {
      key: "modality",
      header: "Modality",
      sortValue: (t) => t.modality,
      cell: (t) => <ModalityTag modality={t.modality} />,
      className: "hidden sm:table-cell",
    },
    {
      key: "supervisor",
      header: "Supervisor",
      sortValue: (t) => ctx.supervisorName(t.supervisorId),
      cell: (t) => <span className="text-muted-foreground">{ctx.supervisorName(t.supervisorId)}</span>,
      className: "hidden xl:table-cell",
    },
    {
      key: "license",
      header: "License expires",
      sortValue: (t) => t.licenseExpiresOn,
      cell: (t) => <LicenseExpiry ymd={t.licenseExpiresOn} now={ctx.now} />,
      className: "hidden md:table-cell",
    },
    {
      key: "employment",
      header: "Employment",
      sortValue: (t) => EMPLOYMENT_STATUS[t.employmentStatus].label,
      cell: (t) => <StatusBadge meta={EMPLOYMENT_STATUS[t.employmentStatus]} />,
      className: "hidden md:table-cell",
    },
    {
      key: "availability",
      header: "Availability",
      sortValue: (t) => TECH_AVAILABILITY[t.availability].label,
      cell: (t) => <StatusBadge meta={TECH_AVAILABILITY[t.availability]} />,
    },
    {
      key: "shift",
      header: "On shift",
      sortValue: (t) => (t.shiftStartedAt ? Date.parse(t.shiftStartedAt) : Number.MAX_SAFE_INTEGER),
      cell: (t) => (
        <span className="tabular text-sm">
          {t.shiftStartedAt && t.availability !== "offline" ? formatDuration(ctx.now - Date.parse(t.shiftStartedAt)) : "—"}
        </span>
      ),
      className: "hidden md:table-cell",
    },
    {
      key: "last",
      header: "Last activity",
      sortValue: (t) => -Date.parse(t.lastActivityAt),
      cell: (t) => (
        <span className="text-xs text-muted-foreground">
          <RelativeTime iso={t.lastActivityAt} now={ctx.now} />
        </span>
      ),
      className: "hidden sm:table-cell text-right",
    },
  ];
}

/** License expiry with a warning inside 30 days and danger once lapsed. */
export function LicenseExpiry({ ymd, now }: { ymd: string; now: number }) {
  const days = daysUntil(ymd, now);
  return (
    <span
      className={cn(
        "tabular text-sm",
        days < 0 && "font-medium text-status-danger",
        days >= 0 && days <= 30 && "font-medium text-status-warning"
      )}
      title={days < 0 ? "License expired" : `${days} days remaining`}
    >
      {formatDateOnly(ymd)}
      {days < 0 ? " · expired" : days <= 30 ? ` · ${days}d` : ""}
    </span>
  );
}

export function sessionColumns(ctx: {
  facilityName: (id: string) => string;
  scannerName: (id: string) => string;
  techName: (id: string) => string;
  timeZone: string;
  now: number;
}): Column<ScanSession>[] {
  const end = (s: ScanSession) => (s.endedAt ? Date.parse(s.endedAt) : ctx.now);
  return [
    {
      key: "id",
      header: "Session",
      sortValue: (s) => s.id,
      cell: (s) => (
        <div>
          <p className="font-mono text-xs font-semibold">{s.id}</p>
          {s.vendorSessionRef ? <p className="font-mono text-[10px] text-muted-foreground">{s.vendorSessionRef}</p> : null}
        </div>
      ),
    },
    {
      key: "facility",
      header: "Facility",
      sortValue: (s) => ctx.facilityName(s.facilityId),
      cell: (s) => <span className="text-muted-foreground">{ctx.facilityName(s.facilityId)}</span>,
      className: "hidden xl:table-cell",
    },
    { key: "scanner", header: "Scanner", sortValue: (s) => ctx.scannerName(s.scannerId), cell: (s) => ctx.scannerName(s.scannerId) },
    {
      key: "tech",
      header: "Technologist",
      sortValue: (s) => ctx.techName(s.technologistId),
      cell: (s) =>
        s.technologistId ? ctx.techName(s.technologistId) : <span className="text-status-warning">Unassigned</span>,
      className: "hidden md:table-cell",
    },
    {
      key: "start",
      header: "Started",
      sortValue: (s) => s.startedAt,
      cell: (s) => <span className="text-xs">{formatDateTime(s.startedAt, ctx.timeZone)}</span>,
      className: "hidden lg:table-cell",
    },
    {
      key: "duration",
      header: "Duration",
      sortValue: (s) => end(s) - Date.parse(s.startedAt),
      cell: (s) =>
        s.status === "requested" || s.status === "assigned" ? (
          <span className="text-xs text-muted-foreground">Waiting {formatDuration(ctx.now - Date.parse(s.createdAt))}</span>
        ) : (
          <span className="tabular">{formatDuration(end(s) - Date.parse(s.startedAt))}</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (s) => SESSION_STATUS[s.status].label,
      cell: (s) => <StatusBadge meta={SESSION_STATUS[s.status]} />,
    },
    {
      key: "connection",
      header: "Connection",
      sortValue: (s) => CONNECTION_STATUS[s.connectionStatus].label,
      cell: (s) =>
        s.endedAt || s.status === "requested" || s.status === "assigned" ? (
          <span className="text-xs text-muted-foreground">—</span>
        ) : (
          <StatusBadge meta={CONNECTION_STATUS[s.connectionStatus]} />
        ),
      className: "hidden sm:table-cell",
    },
  ];
}
