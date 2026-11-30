"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Building2, CalendarClock, Pencil, TriangleAlert } from "lucide-react";
import { RelativeTime } from "@/components/layout/RelativeTime";
import { LicenseExpiry, ModalityTag, sessionColumns as sharedSessionColumns } from "@/components/shared/columns";
import { DataTable } from "@/components/shared/DataTable";
import { DetailHeader, InfoGrid, NotFoundCard } from "@/components/shared/DetailLayout";
import { StatusBadge } from "@/components/status/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { daysUntil } from "@/lib/format";
import { canAccess } from "@/lib/navigation";
import { canManageMasterData } from "@/lib/permissions";
import { EMPLOYMENT_STATUS,  TECH_AVAILABILITY } from "@/lib/status";
import { useStore } from "@/lib/store";
import { TechnologistFormSheet } from "./TechnologistFormSheet";

export function TechnologistDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { catalog, supervisors, user, now, changedIds } = useStore();
  const [editing, setEditing] = useState(false);

  const tech = catalog.technologists.find((t) => t.id === id);
  if (!user) return null;
  if (!tech) return <NotFoundCard entity="Technologist" backHref="/technologists" />;

  const canEdit = canManageMasterData(user.role);
  const canOpenFacilities = canAccess(user.role, "/facilities");
  const name = `${tech.firstName} ${tech.lastName}`;
  const facilities = catalog.facilities.filter((f) => tech.facilityIds.includes(f.id));
  const sessions = catalog.sessions
    .filter((s) => s.technologistId === tech.id)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const licenseDays = daysUntil(tech.licenseExpiresOn, now);

  const sessionCols = sharedSessionColumns({
    facilityName: (fid) => catalog.facilities.find((f) => f.id === fid)?.name ?? "—",
    scannerName: (sid) => catalog.scanners.find((x) => x.id === sid)?.name ?? sid,
    techName: (tid) => {
      const t = catalog.technologists.find((x) => x.id === tid);
      return t ? `${t.firstName} ${t.lastName}` : "—";
    },
    timeZone: user.timeZone,
    now,
  }).filter((c) => !["tech"].includes(c.key));

  return (
    <div className="mx-auto max-w-[1400px]">
      <DetailHeader
        backHref="/technologists"
        backLabel="Technologists"
        title={name}
        subtitle={`${tech.employeeId} · ${tech.certification}`}
        badges={
          <>
            <ModalityTag modality={tech.modality} />
            <span className={changedIds.has(tech.id) ? "live-flash rounded-full" : undefined}>
              <StatusBadge meta={TECH_AVAILABILITY[tech.availability]} />
            </span>
            {tech.employmentStatus !== "active" ? <StatusBadge meta={EMPLOYMENT_STATUS[tech.employmentStatus]} /> : null}
          </>
        }
        actions={
          canEdit ? (
            <Button variant="outline" size="lg" onClick={() => setEditing(true)}>
              <Pencil /> Edit
            </Button>
          ) : null
        }
      />

      {licenseDays <= 30 && tech.employmentStatus === "active" ? (
        <div
          role="alert"
          className={
            licenseDays < 0
              ? "mb-4 flex items-center gap-2.5 rounded-2xl border border-status-danger/30 bg-status-danger/10 px-4 py-3 text-sm"
              : "mb-4 flex items-center gap-2.5 rounded-2xl border border-status-warning/30 bg-status-warning/10 px-4 py-3 text-sm"
          }
        >
          <TriangleAlert className={licenseDays < 0 ? "size-4 text-status-danger" : "size-4 text-status-warning"} />
          {licenseDays < 0
            ? "License has expired. Remote scanning assignments should be paused until it is renewed."
            : `License expires in ${licenseDays} day${licenseDays === 1 ? "" : "s"}.`}
        </div>
      ) : null}

      <Tabs defaultValue="profile" className="gap-4">
        <TabsList className="glass h-10! max-w-full justify-start overflow-x-auto rounded-xl p-1">
          <TabsTrigger value="profile" className="rounded-lg px-3">Profile & license</TabsTrigger>
          <TabsTrigger value="facilities" className="rounded-lg px-3">Facilities ({facilities.length})</TabsTrigger>
          <TabsTrigger value="sessions" className="rounded-lg px-3">Sessions</TabsTrigger>
          <TabsTrigger value="timesheet" className="rounded-lg px-3">Timesheet</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">Profile</CardTitle>
            </CardHeader>
            <CardContent className="px-0">
              <InfoGrid
                items={[
                  { label: "Technologist ID", value: <span className="font-mono">{tech.id}</span> },
                  { label: "Employee ID", value: <span className="font-mono">{tech.employeeId}</span> },
                  { label: "Email", value: tech.email },
                  { label: "Phone", value: tech.phone },
                  { label: "Supervisor", value: supervisors.find((s) => s.id === tech.supervisorId)?.name },
                  { label: "Employment", value: <StatusBadge meta={EMPLOYMENT_STATUS[tech.employmentStatus]} /> },
                  { label: "Last activity", value: <RelativeTime iso={tech.lastActivityAt} now={now} /> },
                ]}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">Licensure</CardTitle>
            </CardHeader>
            <CardContent className="px-0">
              <InfoGrid
                items={[
                  { label: "Modality", value: tech.modality },
                  { label: "Certification", value: tech.certification },
                  { label: "License number", value: <span className="font-mono">{tech.licenseNumber}</span> },
                  { label: "License state", value: tech.licenseState },
                  { label: "Expires", value: <LicenseExpiry ymd={tech.licenseExpiresOn} now={now} /> },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="facilities">
          {facilities.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">No facility assignments</CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {facilities.map((f) => {
                const scanners = catalog.scanners.filter((s) => s.facilityId === f.id && s.active && s.modality === tech.modality);
                const body = (
                  <>
                    <div className="flex items-center gap-2">
                      <Building2 className="size-4 text-muted-foreground" />
                      <span className="font-medium">{f.name}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {f.city}, {f.state}
                    </p>
                    <p className="text-sm">
                      {scanners.length} {tech.modality} scanner{scanners.length === 1 ? "" : "s"}
                    </p>
                  </>
                );
                const cls = "glass flex flex-col gap-2 rounded-2xl p-4";
                return canOpenFacilities ? (
                  <Link key={f.id} href={`/facilities/${f.id}`} className={`${cls} transition-transform hover:-translate-y-0.5`}>
                    {body}
                  </Link>
                ) : (
                  <div key={f.id} className={cls}>
                    {body}
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="sessions">
          <Card>
            <DataTable rows={sessions} columns={sessionCols}
              onRowClick={(s) => router.push(`/sessions/${s.id}`)} rowKey={(s) => s.id} pageSize={10} emptyMessage="No sessions today" />
          </Card>
        </TabsContent>

        <TabsContent value="timesheet">
          <Card>
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <CalendarClock className="size-7 text-muted-foreground" />
              <p className="font-medium">Timesheets arrive in Phase 3</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                Shift, lunch and break totals with supervisor-approved corrections.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {canEdit ? <TechnologistFormSheet open={editing} onOpenChange={setEditing} technologist={tech} /> : null}
    </div>
  );
}
