"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Pencil, Power, PowerOff, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { RelativeTime } from "@/components/layout/RelativeTime";
import { pick, scannerColumns, technologistColumns, sessionColumns as sharedSessionColumns } from "@/components/shared/columns";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable } from "@/components/shared/DataTable";
import { DetailHeader, InfoGrid, NotFoundCard } from "@/components/shared/DetailLayout";
import { StatusBadge } from "@/components/status/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateTime, timeZoneLabel } from "@/lib/format";
import { facilityDeactivationBlockers } from "@/lib/master-data";
import { canManageMasterData } from "@/lib/permissions";
import { ACTIVE_SESSION_STATUSES,  recordStatus } from "@/lib/status";
import { useStore } from "@/lib/store";
import { FacilityFormSheet } from "./FacilityFormSheet";

export function FacilityDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { catalog, supervisors, actions, user, now } = useStore();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const facility = catalog.facilities.find((f) => f.id === id);
  if (!user) return null;
  if (!facility) return <NotFoundCard entity="Facility" backHref="/facilities" />;

  const canEdit = canManageMasterData(user.role);
  const scanners = catalog.scanners.filter((s) => s.facilityId === facility.id);
  const techs = catalog.technologists.filter((t) => t.facilityIds.includes(facility.id));
  const sessions = catalog.sessions
    .filter((s) => s.facilityId === facility.id)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const activity = catalog.activity.filter((a) => a.facilityId === facility.id);
  const blockers = facilityDeactivationBlockers(catalog, facility.id);
  const activeCount = sessions.filter((s) => ACTIVE_SESSION_STATUSES.includes(s.status)).length;

  const facilityName = (fid: string) => catalog.facilities.find((f) => f.id === fid)?.name ?? "";

  const endpointLabel = (kid: string) => catalog.kvmEndpoints.find((k) => k.id === kid)?.label ?? "";
  const supervisorName = (uid: string) => supervisors.find((u) => u.id === uid)?.name ?? "—";

  const sessionCols = sharedSessionColumns({
    facilityName: (fid) => catalog.facilities.find((f) => f.id === fid)?.name ?? "—",
    scannerName: (sid) => catalog.scanners.find((x) => x.id === sid)?.name ?? sid,
    techName: (tid) => {
      const t = catalog.technologists.find((x) => x.id === tid);
      return t ? `${t.firstName} ${t.lastName}` : "—";
    },
    timeZone: facility.timeZone,
    now,
  }).filter((c) => !["facility"].includes(c.key));

  const toggleActive = () => {
    const result = actions.setFacilityActive(facility.id, !facility.active);
    if (result.ok) toast.success(facility.active ? "Facility deactivated" : "Facility reactivated");
    else toast.error(result.error);
    setConfirming(false);
  };

  const stats = [
    { label: "Scanners", value: scanners.filter((s) => s.active).length },
    { label: "In use now", value: scanners.filter((s) => s.active && s.operationalStatus === "in_use").length },
    { label: "Technologists", value: techs.filter((t) => t.employmentStatus !== "terminated").length },
    { label: "Active sessions", value: activeCount },
  ];

  return (
    <div className="mx-auto max-w-[1400px]">
      <DetailHeader
        backHref="/facilities"
        backLabel="Facilities"
        title={facility.name}
        subtitle={`${facility.city}, ${facility.state} · ${timeZoneLabel(facility.timeZone)}`}
        badges={<StatusBadge meta={recordStatus(facility.active)} />}
        actions={
          canEdit ? (
            <>
              <Button variant="outline" size="lg" onClick={() => setEditing(true)}>
                <Pencil /> Edit
              </Button>
              {facility.active ? (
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

      <Tabs defaultValue="overview" className="gap-4">
        <TabsList className="glass h-10! max-w-full justify-start overflow-x-auto rounded-xl p-1">
          <TabsTrigger value="overview" className="rounded-lg px-3">Overview</TabsTrigger>
          <TabsTrigger value="scanners" className="rounded-lg px-3">Scanners ({scanners.length})</TabsTrigger>
          <TabsTrigger value="techs" className="rounded-lg px-3">Technologists ({techs.length})</TabsTrigger>
          <TabsTrigger value="sessions" className="rounded-lg px-3">Sessions</TabsTrigger>
          <TabsTrigger value="activity" className="rounded-lg px-3">Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="glass rounded-2xl p-4">
                <p className="tabular text-2xl font-semibold">{s.value}</p>
                <p className="text-sm text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">Facility information</CardTitle>
            </CardHeader>
            <CardContent className="px-0">
              <InfoGrid
                items={[
                  { label: "Facility ID", value: <span className="font-mono">{facility.id}</span> },
                  { label: "Address", value: facility.address },
                  { label: "City / State / ZIP", value: `${facility.city}, ${facility.state} ${facility.zipCode}` },
                  { label: "Time zone", value: `${timeZoneLabel(facility.timeZone)} · ${facility.timeZone}` },
                  { label: "Contact", value: facility.contactName },
                  { label: "Phone", value: facility.contactPhone },
                  {
                    label: "Email",
                    value: (
                      <a href={`mailto:${facility.contactEmail}`} className="text-primary hover:underline">
                        {facility.contactEmail}
                      </a>
                    ),
                  },
                  { label: "Last updated", value: formatDateTime(facility.updatedAt, user.timeZone) },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="scanners">
          <Card>
            <DataTable
              rows={scanners}
              columns={pick(scannerColumns({ facilityName, endpointLabel, now }), ["name", "modality", "serial", "kvm", "status", "active"])}
              rowKey={(s) => s.id}
              onRowClick={(s) => router.push(`/scanners/${s.id}`)}
              rowMuted={(s) => !s.active}
              emptyMessage="No scanners registered at this facility"
            />
          </Card>
        </TabsContent>

        <TabsContent value="techs">
          <Card>
            <DataTable
              rows={techs}
              columns={pick(technologistColumns({ facilityName, supervisorName, now }), [
                "name",
                "modality",
                "supervisor",
                "employment",
                "availability",
              ])}
              rowKey={(t) => t.id}
              onRowClick={(t) => router.push(`/technologists/${t.id}`)}
              rowMuted={(t) => t.employmentStatus === "terminated"}
              emptyMessage="No technologists assigned"
            />
          </Card>
        </TabsContent>

        <TabsContent value="sessions">
          <Card>
            <DataTable
              rows={sessions}
              columns={sessionCols}
              onRowClick={(s) => router.push(`/sessions/${s.id}`)}
              rowKey={(s) => s.id}
              pageSize={10}
              emptyMessage="No scanning sessions today"
            />
          </Card>
        </TabsContent>

        <TabsContent value="activity">
          <Card>
            <CardContent>
              {activity.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">No recorded activity</p>
              ) : (
                <ol className="flex flex-col divide-y divide-border">
                  {activity.map((a) => (
                    <li key={a.id} className="flex items-start justify-between gap-4 py-2.5 text-sm">
                      <span>{a.message}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        <RelativeTime iso={a.at} now={now} />
                      </span>
                    </li>
                  ))}
                </ol>
              )}
              <p className="mt-3 text-xs text-muted-foreground">
                Full tamper-evident history is available in Audit Logs (Phase 5).
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {canEdit ? (
        <>
          <FacilityFormSheet open={editing} onOpenChange={setEditing} facility={facility} />
          <ConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            title={facility.active ? `Deactivate ${facility.name}?` : `Reactivate ${facility.name}?`}
            description={
              facility.active
                ? "The facility is hidden from operations and can't receive new sessions. History is preserved and it can be reactivated."
                : "The facility becomes available for operations and session assignment again."
            }
            actionLabel={facility.active ? "Deactivate" : "Reactivate"}
            destructive={facility.active}
            confirmText={facility.active ? facility.name : undefined}
            actionDisabled={facility.active && blockers.activeSessions.length > 0}
            onConfirm={toggleActive}
          >
            {facility.active && (blockers.activeSessions.length > 0 || blockers.scannersInUse.length > 0) ? (
              <div className="flex gap-2.5 rounded-xl border border-status-warning/30 bg-status-warning/10 p-3 text-sm">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-status-warning" />
                <div>
                  {blockers.activeSessions.length > 0 ? (
                    <p className="font-medium">
                      {blockers.activeSessions.length} active session(s) must end first.
                    </p>
                  ) : null}
                  {blockers.scannersInUse.length > 0 ? (
                    <p className="text-muted-foreground">
                      In use: {blockers.scannersInUse.map((s) => s.name).join(", ")}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </ConfirmDialog>
        </>
      ) : null}
    </div>
  );
}
