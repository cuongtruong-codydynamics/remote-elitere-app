"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Maximize2, Minimize2 } from "lucide-react";
import { RelativeTime } from "@/components/layout/RelativeTime";
import { ModalityTag } from "@/components/shared/columns";
import { PageHeader } from "@/components/shared/PageHeader";
import { SessionActions } from "@/components/sessions/SessionActions";
import { StatusBadge, StatusDot } from "@/components/status/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDuration } from "@/lib/dashboard";
import { holdingSession } from "@/lib/sessions";
import { CONNECTION_STATUS, SCANNER_STATUS, SESSION_STATUS, TECH_AVAILABILITY } from "@/lib/status";
import { useStore } from "@/lib/store";
import type { Scanner, TechnologistAvailability } from "@/lib/types";
import { cn } from "@/lib/utils";

const ROSTER: { label: string; states: TechnologistAvailability[] }[] = [
  { label: "Available", states: ["available"] },
  { label: "In session", states: ["in_session"] },
  { label: "On break / lunch", states: ["on_break", "on_lunch"] },
  { label: "Offline / unavailable", states: ["offline", "unavailable", "unknown"] },
];

export function LiveOpsView() {
  const { user, data, catalog, now } = useStore();
  const root = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  if (!user) return null;
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen?.();
  };

  const byFacility = data.facilities
    .map((f) => ({ f, scanners: data.scanners.filter((s) => s.facilityId === f.id).sort((a, b) => a.name.localeCompare(b.name)) }))
    .filter((g) => g.scanners.length > 0);
  const requests = data.sessions
    .filter((s) => s.status === "requested" && !s.endedAt)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const interrupted = data.sessions.filter((s) => s.status === "disconnected" && !s.endedAt);
  const count = (fn: (s: Scanner) => boolean) => data.scanners.filter(fn).length;

  const summary = [
    { label: "In use", value: count((s) => s.operationalStatus === "in_use"), tone: "info" as const },
    { label: "Available", value: count((s) => s.operationalStatus === "available"), tone: "success" as const },
    { label: "Offline", value: count((s) => s.operationalStatus === "offline"), tone: "danger" as const },
    { label: "Maintenance / other", value: count((s) => ["maintenance", "unavailable", "unknown"].includes(s.operationalStatus)), tone: "neutral" as const },
    { label: "Open requests", value: requests.length, tone: "warning" as const },
    { label: "Interrupted", value: interrupted.length, tone: interrupted.length ? ("danger" as const) : ("neutral" as const) },
  ];

  return (
    <div
      ref={root}
      className={cn("mx-auto max-w-[1800px]", fullscreen && "max-w-none overflow-y-auto bg-background p-6")}
    >
      {fullscreen ? <div className="app-backdrop" aria-hidden /> : null}
      <PageHeader
        title="Live Operations"
        description={
          <>
            {data.facilities.length} facilit{data.facilities.length === 1 ? "y" : "ies"} · {data.scanners.length} scanners · updates in real time
          </>
        }
        actions={
          <Button variant="outline" size="lg" onClick={toggleFullscreen}>
            {fullscreen ? <Minimize2 /> : <Maximize2 />}
            {fullscreen ? "Exit NOC view" : "NOC view"}
          </Button>
        }
      />

      <section aria-label="Summary" className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {summary.map((s) => (
          <div key={s.label} className="glass flex items-center gap-3 rounded-2xl px-4 py-3">
            <StatusDot tone={s.tone} />
            <div>
              <p className={cn("tabular font-semibold", fullscreen ? "text-3xl" : "text-xl")}>{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid gap-4 xl:grid-cols-[1fr_22rem]">
        <div className="flex flex-col gap-5">
          {byFacility.length === 0 ? (
            <Card className="py-12 text-center text-sm text-muted-foreground">No scanners in this facility scope.</Card>
          ) : null}
          {byFacility.map(({ f, scanners }) => (
            <section key={f.id} aria-label={f.name}>
              <h2 className="mb-2 flex items-baseline gap-2 text-sm font-semibold">
                {f.name}
                <span className="text-xs font-normal text-muted-foreground">
                  {f.city}, {f.state}
                </span>
              </h2>
              <div className={cn("grid gap-3", fullscreen ? "sm:grid-cols-2 2xl:grid-cols-4" : "sm:grid-cols-2 2xl:grid-cols-3")}>
                {scanners.map((s) => (
                  <ScannerCard key={s.id} scanner={s} />
                ))}
              </div>
            </section>
          ))}
        </div>

        <aside className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-sm font-semibold">
                Request queue
                <span className="text-xs font-normal text-muted-foreground">oldest first</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {requests.length === 0 ? <p className="text-sm text-muted-foreground">No open requests.</p> : null}
              {requests.map((r) => {
                const sc = catalog.scanners.find((x) => x.id === r.scannerId);
                const waited = now - Date.parse(r.createdAt);
                return (
                  <div key={r.id} className="flex flex-col gap-2 rounded-xl border border-border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <Link href={`/sessions/${r.id}`} className="font-mono text-xs font-semibold hover:underline">
                        {r.id}
                      </Link>
                      <span className={cn("tabular text-xs", waited > 10 * 60_000 ? "font-semibold text-status-warning" : "text-muted-foreground")}>
                        waiting {formatDuration(waited)}
                      </span>
                    </div>
                    <p className="text-sm">
                      {sc?.name} {sc ? <ModalityTag modality={sc.modality} /> : null}
                    </p>
                    <SessionActions session={r} size="sm" compact />
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">Technologists</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {ROSTER.map((g) => {
                const list = data.technologists.filter((t) => g.states.includes(t.availability));
                return (
                  <div key={g.label}>
                    <p className="mb-1.5 flex items-center justify-between text-xs font-medium text-muted-foreground">
                      {g.label} <span className="tabular">{list.length}</span>
                    </p>
                    <ul className="flex flex-col gap-1">
                      {list.map((t) => {
                        const s = holdingSession(catalog, { technologistId: t.id });
                        return (
                          <li key={t.id} className="flex items-center justify-between gap-2 text-sm">
                            <span className="flex items-center gap-2">
                              <StatusDot tone={TECH_AVAILABILITY[t.availability].tone} live={TECH_AVAILABILITY[t.availability].live} />
                              {t.firstName} {t.lastName}
                              <ModalityTag modality={t.modality} />
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {s ? <span className="font-mono">{s.id}</span> : <RelativeTime iso={t.lastActivityAt} now={now} />}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function ScannerCard({ scanner }: { scanner: Scanner }) {
  const { catalog, changedIds, now } = useStore();
  const s = holdingSession(catalog, { scannerId: scanner.id });
  const tech = s && catalog.technologists.find((t) => t.id === s.technologistId);
  const running = s && (s.status === "connected" || s.status === "in_progress" || s.status === "disconnected");
  const conn = CONNECTION_STATUS[scanner.connectionStatus];
  return (
    <div
      className={cn(
        "glass flex flex-col gap-2 rounded-2xl p-4",
        changedIds.has(scanner.id) && "live-flash",
        s?.status === "disconnected" && "ring-2 ring-status-danger/50",
        scanner.connectionStatus === "disconnected" && !s && "ring-1 ring-status-danger/30"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-medium">{scanner.name}</p>
          <p className="text-xs text-muted-foreground">
            {scanner.manufacturer} {scanner.model}
          </p>
        </div>
        <ModalityTag modality={scanner.modality} />
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <StatusBadge meta={SCANNER_STATUS[scanner.operationalStatus]} />
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground" title={`KVM ${conn.label}`}>
          <StatusDot tone={conn.tone} /> KVM {conn.label.toLowerCase()}
        </span>
      </div>
      <div className="min-h-10 border-t border-border pt-2 text-sm">
        {s ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <Link href={`/sessions/${s.id}`} className="font-mono text-xs font-semibold hover:underline">
                {s.id}
              </Link>
              <StatusBadge meta={SESSION_STATUS[s.status]} />
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {tech ? `${tech.firstName} ${tech.lastName}` : "Unassigned"}
              {running ? ` · ${formatDuration(now - Date.parse(s.startedAt))}` : ""}
            </p>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">Ready · no session</p>
        )}
      </div>
    </div>
  );
}
