"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Check, ShieldCheck, TriangleAlert } from "lucide-react";
import { DetailHeader, InfoGrid, NotFoundCard } from "@/components/shared/DetailLayout";
import { StatusBadge } from "@/components/status/StatusBadge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDuration } from "@/lib/dashboard";
import { formatDateTime } from "@/lib/format";
import { canAccess } from "@/lib/navigation";
import { SESSION_STEPS } from "@/lib/sessions";
import { CONNECTION_STATUS, SESSION_STATUS } from "@/lib/status";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { KvmLogTimeline } from "@/components/kvm/KvmLogTimeline";
import { SessionActions } from "./SessionActions";

export function SessionDetail() {
  const { id } = useParams<{ id: string }>();
  const { catalog, supervisors, user, now, changedIds } = useStore();
  const session = catalog.sessions.find((s) => s.id === id);
  if (!user) return null;
  if (!session) return <NotFoundCard entity="Session" backHref="/sessions" />;

  const facility = catalog.facilities.find((f) => f.id === session.facilityId);
  const scanner = catalog.scanners.find((s) => s.id === session.scannerId);
  const endpoint = catalog.kvmEndpoints.find((k) => k.id === session.kvmEndpointId);
  const tech = catalog.technologists.find((t) => t.id === session.technologistId);
  const tz = facility?.timeZone ?? user.timeZone;
  const logs = catalog.kvmLogs.filter((l) => l.sessionId === session.id);
  const requester = supervisors.find((s) => s.id === session.requestedBy)?.name ?? (session.requestedBy === user.id ? user.name : "Administrator");
  const live = session.status === "connected" || session.status === "in_progress";
  const link = (href: string, label: string) =>
    canAccess(user.role, href) ? (
      <Link href={href} className="text-primary hover:underline">
        {label}
      </Link>
    ) : (
      label
    );

  return (
    <div className="mx-auto max-w-[1400px]">
      <DetailHeader
        backHref="/sessions"
        backLabel="Scanning Sessions"
        title={session.id}
        subtitle={`${scanner?.name ?? "Scanner"} · ${facility?.name ?? ""}`}
        badges={
          <span className={cn("flex gap-1.5", changedIds.has(session.id) && "live-flash rounded-full")}>
            <StatusBadge meta={SESSION_STATUS[session.status]} />
            {!session.endedAt && session.status !== "requested" && session.status !== "assigned" ? (
              <StatusBadge meta={CONNECTION_STATUS[session.connectionStatus]} />
            ) : null}
          </span>
        }
      />

      <div className="glass mb-4 flex flex-col gap-4 rounded-3xl p-5">
        <Stepper status={session.status} />
        {session.status === "disconnected" && !session.endedAt ? (
          <p role="alert" className="flex gap-2 rounded-xl border border-status-danger/30 bg-status-danger/10 p-3 text-sm">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-status-danger" />
            The KVM connection dropped. The assigned technologist can reconnect once the endpoint is back online, or close the session as
            failed. Clinical control remains with onsite staff in the vendor system.
          </p>
        ) : null}
        <SessionActions session={session} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_24rem]">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Session record</CardTitle>
            <CardDescription className="text-xs">Times in {facility?.name ?? "facility"} local time</CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <InfoGrid
              items={[
                { label: "Session ID", value: <span className="font-mono">{session.id}</span> },
                { label: "Facility", value: facility ? link(`/facilities/${facility.id}`, facility.name) : "—" },
                { label: "Scanner", value: scanner ? link(`/scanners/${scanner.id}`, scanner.name) : "—" },
                { label: "KVM endpoint", value: endpoint ? link(`/kvm/${endpoint.id}`, endpoint.label) : "—" },
                {
                  label: "Technologist",
                  value: tech ? link(`/technologists/${tech.id}`, `${tech.firstName} ${tech.lastName}`) : <span className="text-status-warning">Unassigned</span>,
                },
                { label: "Vendor session reference", value: session.vendorSessionRef ? <span className="font-mono">{session.vendorSessionRef}</span> : "Not launched" },
                {
                  label: session.status === "requested" || session.status === "assigned" ? "Requested" : "Session start",
                  value: formatDateTime(session.startedAt, tz),
                },
                { label: "Session end", value: session.endedAt ? formatDateTime(session.endedAt, tz) : live ? "Running" : "—" },
                {
                  label: "Duration",
                  value:
                    session.status === "requested" || session.status === "assigned"
                      ? "—"
                      : formatDuration((session.endedAt ? Date.parse(session.endedAt) : now) - Date.parse(session.startedAt)),
                },
                { label: "Requested by", value: requester },
                { label: "Created", value: formatDateTime(session.createdAt, tz) },
                { label: "Last modified", value: formatDateTime(session.modifiedAt, tz) },
                { label: "Completion notes", value: session.completionNotes },
              ]}
            />
          </CardContent>
        </Card>
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">Connection timeline</CardTitle>
              <CardDescription className="text-xs">From the KVM connection log</CardDescription>
            </CardHeader>
            <CardContent>
              <KvmLogTimeline logs={logs} timeZone={tz} empty="No connection events yet — the vendor session hasn't been launched." />
            </CardContent>
          </Card>
          <p className="flex gap-2 rounded-2xl bg-muted/70 p-3 text-xs text-muted-foreground">
            <ShieldCheck className="mt-px size-3.5 shrink-0" />
            Session records hold operational data only. Patient information and DICOM images are never stored in RemoteScan.
          </p>
        </div>
      </div>
    </div>
  );
}

function Stepper({ status }: { status: string }) {
  const terminal = status === "cancelled" || status === "failed" || status === "disconnected";
  // Where a terminal/branch status sits on the happy path.
  const reached =
    status === "cancelled" ? 1 : status === "failed" || status === "disconnected" ? 3 : SESSION_STEPS.indexOf(status as never);
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-2" aria-label="Session progress">
      {SESSION_STEPS.map((step, i) => {
        const done = i < reached || (i === reached && status === "completed");
        const current = i === reached && !terminal && status !== "completed";
        const broken = terminal && i === reached;
        return (
          <li key={step} className="flex items-center gap-2">
            <span
              aria-current={current ? "step" : undefined}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
                done && "bg-status-success/12 text-status-success",
                current && "bg-status-info/15 text-status-info ring-1 ring-status-info/30",
                broken && "bg-status-danger/12 text-status-danger ring-1 ring-status-danger/30",
                !done && !current && !broken && "bg-muted text-muted-foreground"
              )}
            >
              {done ? <Check className="size-3" /> : null}
              {broken ? SESSION_STATUS[status as keyof typeof SESSION_STATUS].label : SESSION_STATUS[step].label}
            </span>
            {i < SESSION_STEPS.length - 1 ? <span aria-hidden className="h-px w-4 bg-border" /> : null}
          </li>
        );
      })}
    </ol>
  );
}
