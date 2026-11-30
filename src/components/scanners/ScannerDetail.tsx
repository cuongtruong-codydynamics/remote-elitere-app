"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Info, Pencil, Power, PowerOff } from "lucide-react";
import { toast } from "sonner";
import { RelativeTime } from "@/components/layout/RelativeTime";
import { ModalityTag, sessionColumns as sharedSessionColumns } from "@/components/shared/columns";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable } from "@/components/shared/DataTable";
import { DetailHeader, InfoGrid, NotFoundCard } from "@/components/shared/DetailLayout";
import { StatusBadge } from "@/components/status/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { canAccess } from "@/lib/navigation";
import { canManageMasterData } from "@/lib/permissions";
import { ACTIVE_SESSION_STATUSES, CONNECTION_STATUS, SCANNER_STATUS,  recordStatus } from "@/lib/status";
import { useStore } from "@/lib/store";
import { ScannerFormSheet } from "./ScannerFormSheet";

export function ScannerDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { catalog, actions, user, now, changedIds } = useStore();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const scanner = catalog.scanners.find((s) => s.id === id);
  if (!user) return null;
  if (!scanner) return <NotFoundCard entity="Scanner" backHref="/scanners" />;

  const facility = catalog.facilities.find((f) => f.id === scanner.facilityId);
  const tz = facility?.timeZone ?? user.timeZone;
  const endpoint = catalog.kvmEndpoints.find((k) => k.id === scanner.kvmEndpointId);
  const canEdit = canManageMasterData(user.role);
  const sessions = catalog.sessions
    .filter((s) => s.scannerId === scanner.id)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const activeSession = sessions.find((s) => ACTIVE_SESSION_STATUSES.includes(s.status));
  const techName = (tid: string) => {
    const t = catalog.technologists.find((x) => x.id === tid);
    return t ? `${t.firstName} ${t.lastName}` : tid;
  };

  const sessionCols = sharedSessionColumns({
    facilityName: (fid) => catalog.facilities.find((f) => f.id === fid)?.name ?? "—",
    scannerName: (sid) => catalog.scanners.find((x) => x.id === sid)?.name ?? sid,
    techName: (tid) => {
      const t = catalog.technologists.find((x) => x.id === tid);
      return t ? `${t.firstName} ${t.lastName}` : "—";
    },
    timeZone: tz,
    now,
  }).filter((c) => !["facility", "scanner"].includes(c.key));

  const toggleActive = () => {
    const result = actions.setScannerActive(scanner.id, !scanner.active);
    if (result.ok) toast.success(scanner.active ? "Scanner deactivated" : "Scanner reactivated");
    else toast.error(result.error);
    setConfirming(false);
  };

  return (
    <div className="mx-auto max-w-[1400px]">
      <DetailHeader
        backHref="/scanners"
        backLabel="Scanners"
        title={scanner.name}
        subtitle={
          <>
            {scanner.manufacturer} {scanner.model} ·{" "}
            {facility && canAccess(user.role, "/facilities") ? (
              <Link href={`/facilities/${facility.id}`} className="text-primary hover:underline">
                {facility.name}
              </Link>
            ) : (
              (facility?.name ?? "Unknown facility")
            )}
          </>
        }
        badges={
          <>
            <ModalityTag modality={scanner.modality} />
            <StatusBadge meta={SCANNER_STATUS[scanner.operationalStatus]} />
            {!scanner.active ? <StatusBadge meta={recordStatus(false)} /> : null}
          </>
        }
        actions={
          canEdit ? (
            <>
              <Button variant="outline" size="lg" onClick={() => setEditing(true)}>
                <Pencil /> Edit
              </Button>
              {scanner.active ? (
                <Button variant="destructive" size="lg" onClick={() => setConfirming(true)}>
                  <PowerOff /> Deactivate
                </Button>
              ) : (
                <Button variant="outline" size="lg" onClick={() => setConfirming(true)}>
                  <Power /> Reactivate
                </Button>
              )}
            </>
          ) : null
        }
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Scanner information</CardTitle>
          </CardHeader>
          <CardContent className="px-0">
            <InfoGrid
              items={[
                { label: "Scanner ID", value: <span className="font-mono">{scanner.id}</span> },
                { label: "Facility", value: facility?.name },
                { label: "Modality", value: scanner.modality },
                { label: "Manufacturer", value: scanner.manufacturer },
                { label: "Model", value: scanner.model },
                { label: "Serial number", value: <span className="font-mono">{scanner.serialNumber}</span> },
                { label: "Software version", value: <span className="font-mono">{scanner.softwareVersion}</span> },
                { label: "Operational status", value: <StatusBadge meta={SCANNER_STATUS[scanner.operationalStatus]} /> },
                { label: "Record", value: <StatusBadge meta={recordStatus(scanner.active)} /> },
              ]}
            />
          </CardContent>
        </Card>

        <Card className={changedIds.has(scanner.id) ? "live-flash" : undefined}>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">KVM connection</CardTitle>
            <CardDescription className="text-xs">Updates in real time</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {endpoint ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-semibold">{endpoint.label}</span>
                  <StatusBadge meta={CONNECTION_STATUS[scanner.connectionStatus]} />
                </div>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Provider</dt>
                    <dd className="font-medium">{endpoint.provider} (simulated)</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Last connection</dt>
                    <dd className="font-medium">
                      <RelativeTime iso={scanner.lastConnectionAt} now={now} />
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-muted-foreground">Current session</dt>
                    <dd className="font-medium">
                      {activeSession ? `${activeSession.id} · ${techName(activeSession.technologistId)}` : "None"}
                    </dd>
                  </div>
                </dl>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">No KVM endpoint linked to this scanner.</p>
            )}
            <p className="flex gap-2 rounded-xl bg-muted/70 p-3 text-xs text-muted-foreground">
              <Info className="mt-px size-3.5 shrink-0" />
              Vendor-approved remote sessions launch from KVM Connections (Phase 4). This app never sends scanner
              control commands.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="text-sm font-semibold">Scanning sessions</CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          <DataTable
            rows={sessions}
            columns={sessionCols}
              onRowClick={(s) => router.push(`/sessions/${s.id}`)}
            rowKey={(s) => s.id}
            pageSize={8}
            emptyMessage="No sessions on this scanner today"
          />
        </CardContent>
      </Card>

      {canEdit ? (
        <>
          <ScannerFormSheet open={editing} onOpenChange={setEditing} scanner={scanner} />
          <ConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            title={scanner.active ? `Deactivate ${scanner.name}?` : `Reactivate ${scanner.name}?`}
            description={
              scanner.active
                ? "The scanner is removed from monitoring and session assignment. Its history is kept."
                : "The scanner returns to inventory and monitoring."
            }
            actionLabel={scanner.active ? "Deactivate" : "Reactivate"}
            destructive={scanner.active}
            actionDisabled={scanner.active && !!activeSession}
            onConfirm={toggleActive}
          >
            {scanner.active && activeSession ? (
              <p className="rounded-xl border border-status-warning/30 bg-status-warning/10 p-3 text-sm">
                Session {activeSession.id} is in progress on this scanner — it must end first.
              </p>
            ) : null}
          </ConfirmDialog>
        </>
      ) : null}
    </div>
  );
}
