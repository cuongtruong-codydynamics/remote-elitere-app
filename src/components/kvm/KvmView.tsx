"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Grid2x2, Grid3x3, List, Plus } from "lucide-react";
import { RelativeTime } from "@/components/layout/RelativeTime";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { ANY, FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { SessionActions } from "@/components/sessions/SessionActions";
import { StatusBadge, StatusDot } from "@/components/status/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { canManageMasterData } from "@/lib/permissions";
import { holdingSession } from "@/lib/sessions";
import { CONNECTION_STATUS, SESSION_STATUS } from "@/lib/status";
import { useStore } from "@/lib/store";
import type { ConnectionStatus, KvmEndpoint, Scanner } from "@/lib/types";
import { cn } from "@/lib/utils";
import { KvmEndpointSheet } from "./KvmEndpointSheet";
import { SimulatedPreview, previewAccess } from "./SimulatedPreview";

type Layout = "2" | "3" | "table";
const DAY = 86_400_000;

interface Row {
  endpoint: KvmEndpoint;
  scanner?: Scanner;
}

export function KvmView() {
  const { user, catalog, data, changedIds, now } = useStore();
  const router = useRouter();
  const [layout, setLayout] = useState<Layout>("3");
  const [status, setStatus] = useState<string>(ANY);
  const [registering, setRegistering] = useState(false);
  if (!user) return null;

  const isAdmin = canManageMasterData(user.role);
  const isTech = user.role === "technologist";
  const scopeScanners = new Set(data.scanners.map((s) => s.id));
  const rows: Row[] = catalog.kvmEndpoints
    .filter((k) => k.active || isAdmin)
    .map((endpoint) => ({ endpoint, scanner: catalog.scanners.find((s) => s.kvmEndpointId === endpoint.id) }))
    // Linked endpoints follow the top-bar facility scope; admins also see spares.
    .filter((r) => (r.scanner ? scopeScanners.has(r.scanner.id) : isAdmin))
    .filter((r) => status === ANY || connectionOf(r) === status)
    .sort((a, b) => a.endpoint.label.localeCompare(b.endpoint.label));

  const linked = rows.filter((r) => r.scanner && r.endpoint.active);
  const counts = (c: ConnectionStatus) => linked.filter((r) => connectionOf(r) === c).length;
  const facilityName = (id: string) => catalog.facilities.find((f) => f.id === id)?.name ?? "—";
  const techName = (id: string) => {
    const t = catalog.technologists.find((x) => x.id === id);
    return t ? `${t.firstName} ${t.lastName}` : "Unassigned";
  };
  const interruptions = (k: KvmEndpoint) =>
    catalog.kvmLogs.filter((l) => l.endpointId === k.id && (l.event === "interrupted" || l.event === "error") && now - Date.parse(l.at) < DAY).length;

  const columns: Column<Row>[] = [
    {
      key: "label",
      header: "Endpoint",
      sortValue: (r) => r.endpoint.label,
      cell: (r) => (
        <div>
          <p className="font-mono text-sm font-semibold">{r.endpoint.label}</p>
          <p className="text-xs text-muted-foreground">{r.endpoint.provider} provider</p>
        </div>
      ),
    },
    {
      key: "scanner",
      header: "Scanner",
      sortValue: (r) => r.scanner?.name ?? "~",
      cell: (r) =>
        r.scanner ? (
          <div>
            <p>{r.scanner.name}</p>
            <p className="text-xs text-muted-foreground">{facilityName(r.scanner.facilityId)}</p>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">Not linked</span>
        ),
    },
    {
      key: "status",
      header: "Connection",
      sortValue: (r) => CONNECTION_STATUS[connectionOf(r)].label,
      cell: (r) =>
        r.endpoint.active ? <StatusBadge meta={CONNECTION_STATUS[connectionOf(r)]} /> : <span className="text-xs text-muted-foreground">Deactivated</span>,
    },
    {
      key: "session",
      header: "Current session",
      cell: (r) => {
        const s = r.scanner && holdingSession(catalog, { scannerId: r.scanner.id });
        return s ? (
          <div className="text-sm">
            <span className="font-mono text-xs">{s.id}</span> · {techName(s.technologistId)}
            <div>
              <StatusBadge meta={SESSION_STATUS[s.status]} />
            </div>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">Idle</span>
        );
      },
      className: "hidden md:table-cell",
    },
    {
      key: "preview",
      header: "Preview",
      sortValue: (r) => (r.endpoint.supportsPreview ? 0 : 1),
      cell: (r) => <span className="text-xs text-muted-foreground">{r.endpoint.supportsPreview ? "Supported" : "Not supported"}</span>,
      className: "hidden lg:table-cell",
    },
    {
      key: "interruptions",
      header: "Interruptions (24h)",
      sortValue: (r) => interruptions(r.endpoint),
      cell: (r) => {
        const n = interruptions(r.endpoint);
        return <span className={cn("tabular", n > 0 && "font-semibold text-status-danger")}>{n}</span>;
      },
      className: "hidden lg:table-cell text-right",
    },
    {
      key: "heartbeat",
      header: "Last heartbeat",
      sortValue: (r) => (r.scanner ? -Date.parse(r.scanner.lastConnectionAt) : 0),
      cell: (r) => (
        <span className="text-xs text-muted-foreground">{r.scanner ? <RelativeTime iso={r.scanner.lastConnectionAt} now={now} /> : "—"}</span>
      ),
      className: "hidden xl:table-cell text-right",
    },
  ];

  return (
    <div className="mx-auto max-w-[1700px]">
      <PageHeader
        title="KVM Connections"
        description={
          isTech
            ? "Endpoints at your facilities. Remote sessions launch only for exams assigned to you."
            : "Monitor every KVM link at once. Remote control happens only in the vendor's approved client."
        }
        actions={
          isAdmin ? (
            <Button size="lg" onClick={() => setRegistering(true)}>
              <Plus /> Register endpoint
            </Button>
          ) : null
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(["online", "degraded", "disconnected", "unknown"] as const).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setStatus(status === c ? ANY : c)}
            aria-pressed={status === c}
            className={cn(
              "glass flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors",
              status === c && "ring-2 ring-brand-secondary/50"
            )}
          >
            <StatusDot tone={CONNECTION_STATUS[c].tone} live={c === "online"} />
            <span className="tabular font-semibold">{counts(c)}</span>
            <span className="text-muted-foreground">{CONNECTION_STATUS[c].label}</span>
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2">
          <FilterSelect
            label="Status"
            value={status}
            onChange={setStatus}
            options={Object.entries(CONNECTION_STATUS).map(([value, m]) => ({ value, label: m.label }))}
          />
          <div className="glass flex rounded-xl p-1" role="radiogroup" aria-label="Layout">
            {(
              [
                ["2", Grid2x2, "2 × 2 grid"],
                ["3", Grid3x3, "3 × 3 grid"],
                ["table", List, "Table"],
              ] as const
            ).map(([v, Icon, label]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={layout === v}
                aria-label={label}
                title={label}
                onClick={() => setLayout(v)}
                className={cn("rounded-lg p-1.5 text-muted-foreground", layout === v && "bg-background/80 text-foreground shadow-sm")}
              >
                <Icon className="size-4" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {layout === "table" ? (
        <Card>
          <DataTable
            rows={rows}
            columns={columns}
            rowKey={(r) => r.endpoint.id}
            searchText={(r) => `${r.endpoint.label} ${r.scanner?.name ?? ""} ${r.scanner ? facilityName(r.scanner.facilityId) : ""}`}
            searchPlaceholder="Search endpoint or scanner"
            highlightKeys={new Set(rows.filter((r) => r.scanner && changedIds.has(r.scanner.id)).map((r) => r.endpoint.id))}
            onRowClick={(r) => router.push(`/kvm/${r.endpoint.id}`)}
            rowMuted={(r) => !r.endpoint.active}
            pageSize={15}
            emptyMessage="No endpoints match"
          />
        </Card>
      ) : linked.length === 0 ? (
        <Card className="py-12 text-center text-sm text-muted-foreground">No linked endpoints in this scope.</Card>
      ) : (
        <div className={cn("grid gap-4", layout === "2" ? "md:grid-cols-2" : "sm:grid-cols-2 xl:grid-cols-3")}>
          {linked.map((r) => (
            <KvmTile key={r.endpoint.id} endpoint={r.endpoint} scanner={r.scanner!} flash={changedIds.has(r.scanner!.id)} />
          ))}
        </div>
      )}

      {isAdmin ? (
        <KvmEndpointSheet open={registering} onOpenChange={setRegistering} onSaved={(id) => router.push(`/kvm/${id}`)} />
      ) : null}
    </div>
  );
}

function connectionOf(r: Row): ConnectionStatus {
  return r.scanner ? r.scanner.connectionStatus : "unknown";
}

function KvmTile({ endpoint, scanner, flash }: { endpoint: KvmEndpoint; scanner: Scanner; flash: boolean }) {
  const { user, catalog, now } = useStore();
  if (!user) return null;
  const session = holdingSession(catalog, { scannerId: scanner.id });
  const facility = catalog.facilities.find((f) => f.id === scanner.facilityId);
  const tech = session && catalog.technologists.find((t) => t.id === session.technologistId);
  const mineLive =
    !!session &&
    session.technologistId === user.technologistId &&
    (session.status === "connected" || session.status === "in_progress" || session.status === "disconnected");
  const { access, reason } = previewAccess({ supportsPreview: endpoint.supportsPreview, role: user.role, isAssignedTechInSession: mineLive });

  return (
    <Card className={cn("gap-3 py-3", flash && "live-flash")}>
      <div className="px-3">
        <SimulatedPreview
          label={endpoint.label}
          connection={scanner.connectionStatus}
          access={access}
          restrictedReason={reason}
          now={now}
          timeZone={facility?.timeZone ?? user.timeZone}
        />
      </div>
      <div className="flex items-start justify-between gap-2 px-4">
        <div className="min-w-0">
          <Link href={`/kvm/${endpoint.id}`} className="font-medium hover:underline">
            {scanner.name}
          </Link>
          <p className="truncate text-xs text-muted-foreground">
            <span className="font-mono">{endpoint.label}</span> · {facility?.name}
          </p>
        </div>
        <StatusBadge meta={CONNECTION_STATUS[scanner.connectionStatus]} />
      </div>
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-2 border-t border-border px-4 pt-3 text-sm">
        {session ? (
          <span className="min-w-0">
            <Link href={`/sessions/${session.id}`} className="font-mono text-xs hover:underline">
              {session.id}
            </Link>{" "}
            · {tech ? `${tech.firstName} ${tech.lastName}` : <span className="text-status-warning">Unassigned</span>}{" "}
            <StatusBadge meta={SESSION_STATUS[session.status]} className="ml-1" />
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">
            Idle · heartbeat <RelativeTime iso={scanner.lastConnectionAt} now={now} />
          </span>
        )}
      </div>
      {session && user.role === "technologist" ? (
        <div className="px-4">
          <SessionActions session={session} size="sm" compact />
        </div>
      ) : null}
    </Card>
  );
}
