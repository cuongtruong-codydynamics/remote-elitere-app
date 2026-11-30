"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { KeyRound, Pencil, Power, PowerOff } from "lucide-react";
import { toast } from "sonner";
import { sessionColumns } from "@/components/shared/columns";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable } from "@/components/shared/DataTable";
import { DetailHeader, InfoGrid, NotFoundCard } from "@/components/shared/DetailLayout";
import { SessionActions } from "@/components/sessions/SessionActions";
import { StatusBadge } from "@/components/status/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/format";
import { canAccess } from "@/lib/navigation";
import { canManageMasterData } from "@/lib/permissions";
import { holdingSession } from "@/lib/sessions";
import { CONNECTION_STATUS, recordStatus } from "@/lib/status";
import { useStore } from "@/lib/store";
import { KvmEndpointSheet } from "./KvmEndpointSheet";
import { KvmLogTimeline } from "./KvmLogTimeline";
import { SimulatedPreview, previewAccess } from "./SimulatedPreview";

const DAY = 86_400_000;

export function KvmDetail() {
  const { id } = useParams<{ id: string }>();
  const { user, catalog, actions, now, changedIds } = useStore();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const endpoint = catalog.kvmEndpoints.find((k) => k.id === id);
  if (!user) return null;
  if (!endpoint) return <NotFoundCard entity="KVM endpoint" backHref="/kvm" />;

  const isAdmin = canManageMasterData(user.role);
  const scanner = catalog.scanners.find((s) => s.kvmEndpointId === endpoint.id);
  const facility = scanner && catalog.facilities.find((f) => f.id === scanner.facilityId);
  const tz = facility?.timeZone ?? user.timeZone;
  const connection = scanner && endpoint.active ? scanner.connectionStatus : "unknown";
  const session = scanner ? holdingSession(catalog, { scannerId: scanner.id }) : undefined;
  const logs = catalog.kvmLogs.filter((l) => l.endpointId === endpoint.id);
  const issues24h = logs.filter((l) => (l.event === "interrupted" || l.event === "error") && now - Date.parse(l.at) < DAY).length;
  const sessions = catalog.sessions
    .filter((s) => s.kvmEndpointId === endpoint.id)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const mineLive =
    !!session &&
    session.technologistId === user.technologistId &&
    ["connected", "in_progress", "disconnected"].includes(session.status);
  const { access, reason } = previewAccess({ supportsPreview: endpoint.supportsPreview, role: user.role, isAssignedTechInSession: mineLive });

  const toggle = () => {
    const r = actions.setKvmEndpointActive(endpoint.id, !endpoint.active);
    if (r.ok) toast.success(endpoint.active ? "Endpoint deactivated" : "Endpoint reactivated");
    else toast.error(r.error);
    setConfirming(false);
  };

  return (
    <div className="mx-auto max-w-[1400px]">
      <DetailHeader
        backHref="/kvm"
        backLabel="KVM Connections"
        title={endpoint.label}
        subtitle={scanner ? `${scanner.name} · ${facility?.name ?? ""}` : "Not linked to a scanner"}
        badges={
          <>
            {endpoint.active ? <StatusBadge meta={CONNECTION_STATUS[connection]} /> : null}
            {!endpoint.active ? <StatusBadge meta={recordStatus(false)} /> : null}
          </>
        }
        actions={
          isAdmin ? (
            <>
              <Button variant="outline" size="lg" onClick={() => setEditing(true)}>
                <Pencil /> Edit
              </Button>
              <Button variant={endpoint.active ? "destructive" : "outline"} size="lg" onClick={() => setConfirming(true)}>
                {endpoint.active ? <PowerOff /> : <Power />} {endpoint.active ? "Deactivate" : "Reactivate"}
              </Button>
            </>
          ) : null
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_26rem]">
        <div className="flex flex-col gap-4">
          <Card className={scanner && changedIds.has(scanner.id) ? "live-flash" : undefined}>
            <CardContent className="flex flex-col gap-4">
              <SimulatedPreview
                label={endpoint.label}
                connection={connection}
                access={endpoint.active ? access : "restricted"}
                restrictedReason={endpoint.active ? reason : "Endpoint deactivated"}
                now={now}
                timeZone={tz}
              />
              {session ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm">
                    Current session{" "}
                    <Link href={`/sessions/${session.id}`} className="font-mono font-semibold hover:underline">
                      {session.id}
                    </Link>
                  </p>
                  <SessionActions session={session} compact />
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No session on this endpoint.</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">Endpoint</CardTitle>
            </CardHeader>
            <CardContent className="px-0">
              <InfoGrid
                items={[
                  { label: "Endpoint ID", value: <span className="font-mono">{endpoint.id}</span> },
                  { label: "Provider", value: `${endpoint.provider} (IKvmProvider)` },
                  { label: "Screen preview", value: endpoint.supportsPreview ? "Supported by vendor" : "Not supported" },
                  {
                    label: "Linked scanner",
                    value: scanner ? (canAccess(user.role, "/scanners") ? <Link className="text-primary hover:underline" href={`/scanners/${scanner.id}`}>{scanner.name}</Link> : scanner.name) : "—",
                  },
                  { label: "Facility", value: facility?.name },
                  { label: "Interruptions (24h)", value: <span className={issues24h ? "font-semibold text-status-danger" : undefined}>{issues24h}</span> },
                  { label: "Registered", value: formatDateTime(endpoint.registeredAt, user.timeZone) },
                  {
                    label: "Credentials",
                    value: (
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <KeyRound className="size-3.5" /> Azure Key Vault
                      </span>
                    ),
                  },
                  { label: "Notes", value: endpoint.notes },
                ]}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">Sessions via this endpoint</CardTitle>
            </CardHeader>
            <CardContent className="px-0">
              <DataTable
                rows={sessions}
                columns={sessionColumns({
                  facilityName: (fid) => catalog.facilities.find((f) => f.id === fid)?.name ?? "—",
                  scannerName: (sid) => catalog.scanners.find((s) => s.id === sid)?.name ?? sid,
                  techName: (tid) => {
                    const t = catalog.technologists.find((x) => x.id === tid);
                    return t ? `${t.firstName} ${t.lastName}` : "—";
                  },
                  timeZone: tz,
                  now,
                }).filter((c) => c.key !== "facility" && c.key !== "scanner")}
                rowKey={(s) => s.id}
                pageSize={8}
                emptyMessage="No sessions yet"
              />
            </CardContent>
          </Card>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Connection log</CardTitle>
            <CardDescription className="text-xs">Connections, interruptions and errors</CardDescription>
          </CardHeader>
          <CardContent>
            <KvmLogTimeline logs={logs} timeZone={tz} showSession />
          </CardContent>
        </Card>
      </div>

      {isAdmin ? (
        <>
          <KvmEndpointSheet open={editing} onOpenChange={setEditing} endpoint={endpoint} />
          <ConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            title={endpoint.active ? `Deactivate ${endpoint.label}?` : `Reactivate ${endpoint.label}?`}
            description={
              endpoint.active
                ? `Monitoring stops and ${scanner ? `${scanner.name} is unlinked` : "the endpoint can't be linked"}. The connection log is kept.`
                : "The endpoint can be linked to a scanner again."
            }
            actionLabel={endpoint.active ? "Deactivate" : "Reactivate"}
            destructive={endpoint.active}
            confirmText={endpoint.active ? endpoint.label : undefined}
            actionDisabled={endpoint.active && !!session}
            onConfirm={toggle}
          >
            {endpoint.active && session ? (
              <p className="rounded-xl border border-status-warning/30 bg-status-warning/10 p-3 text-sm">
                {session.id} is still open on this endpoint — it must finish first.
              </p>
            ) : null}
          </ConfirmDialog>
        </>
      ) : null}
    </div>
  );
}
