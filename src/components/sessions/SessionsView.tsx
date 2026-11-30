"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { sessionColumns } from "@/components/shared/columns";
import { DataTable } from "@/components/shared/DataTable";
import { ANY, FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isHolding } from "@/lib/sessions";
import { SESSION_STATUS } from "@/lib/status";
import { useStore } from "@/lib/store";
import { dayKey } from "@/lib/time-zone";
import type { ScanSession } from "@/lib/types";
import { NewSessionSheet } from "./NewSessionSheet";

type View = "mine" | "open" | "all";

export function SessionsView() {
  const { user, data, catalog, changedIds, now } = useStore();
  const router = useRouter();
  const isTech = user?.role === "technologist";
  const isManager = user?.role === "administrator" || user?.role === "supervisor";
  const [view, setView] = useState<View>(isTech ? "mine" : "all");
  const [status, setStatus] = useState<string>(ANY);
  const [period, setPeriod] = useState<string>("today");
  const [creating, setCreating] = useState(false);

  if (!user) return null;
  const tz = user.timeZone;
  const today = dayKey(now, tz);
  const name = (id: string) => {
    const t = catalog.technologists.find((x) => x.id === id);
    return t ? `${t.firstName} ${t.lastName}` : "—";
  };
  const columns = sessionColumns({
    facilityName: (id) => catalog.facilities.find((f) => f.id === id)?.name ?? "—",
    scannerName: (id) => catalog.scanners.find((s) => s.id === id)?.name ?? id,
    techName: name,
    timeZone: tz,
    now,
  });

  const me = user.technologistId;
  const myModality = catalog.technologists.find((t) => t.id === me)?.modality;
  const openRequests = data.sessions.filter(
    (s) => s.status === "requested" && (!isTech || catalog.scanners.find((x) => x.id === s.scannerId)?.modality === myModality)
  );

  const inPeriod = (s: ScanSession) =>
    period === ANY ||
    isHolding(s) ||
    (period === "today" ? dayKey(s.startedAt, tz) === today : now - Date.parse(s.startedAt) < 7 * 86_400_000);

  const rows = (view === "mine" ? data.sessions.filter((s) => s.technologistId === me) : view === "open" ? openRequests : data.sessions)
    .filter((s) => (status === ANY ? true : status === "active" ? isHolding(s) : s.status === status))
    .filter(inPeriod)
    // Live work first, then newest.
    .sort((a, b) => Number(isHolding(b)) - Number(isHolding(a)) || b.startedAt.localeCompare(a.startedAt));

  const active = data.sessions.filter((s) => s.status === "connected" || s.status === "in_progress").length;
  const interrupted = data.sessions.filter((s) => s.status === "disconnected" && !s.endedAt).length;

  return (
    <div className="mx-auto max-w-[1600px]">
      <PageHeader
        title="Scanning Sessions"
        description={
          <>
            {active} active · {openRequests.length} open request{openRequests.length === 1 ? "" : "s"}
            {interrupted ? <span className="ml-1 font-medium text-status-danger">· {interrupted} interrupted</span> : null}
          </>
        }
        actions={
          isManager ? (
            <Button size="lg" onClick={() => setCreating(true)}>
              <Plus /> New session
            </Button>
          ) : null
        }
      />

      {isTech ? (
        <Tabs value={view} onValueChange={(v) => setView(v as View)} className="mb-4">
          <TabsList className="glass h-10! rounded-xl p-1">
            <TabsTrigger value="mine" className="rounded-lg px-3">My sessions</TabsTrigger>
            <TabsTrigger value="open" className="rounded-lg px-3">
              Open requests
              {openRequests.length ? (
                <span className="ml-1.5 rounded-full bg-status-warning/15 px-1.5 text-[11px] font-semibold text-status-warning">
                  {openRequests.length}
                </span>
              ) : null}
            </TabsTrigger>
            <TabsTrigger value="all" className="rounded-lg px-3">All at my facilities</TabsTrigger>
          </TabsList>
        </Tabs>
      ) : null}

      <Card>
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(s) => s.id}
          searchText={(s) =>
            `${s.id} ${s.vendorSessionRef ?? ""} ${catalog.scanners.find((x) => x.id === s.scannerId)?.name ?? ""} ${name(s.technologistId)}`
          }
          searchPlaceholder="Search ID, scanner, technologist"
          highlightKeys={changedIds}
          onRowClick={(s) => router.push(`/sessions/${s.id}`)}
          pageSize={15}
          emptyMessage={view === "open" ? "No open requests right now" : "No sessions match these filters"}
          toolbar={
            <>
              <FilterSelect
                label="Status"
                value={status}
                onChange={setStatus}
                options={[
                  { value: "active", label: "Open & active" },
                  ...Object.entries(SESSION_STATUS).map(([value, m]) => ({ value, label: m.label })),
                ]}
              />
              <FilterSelect
                label="Period"
                value={period}
                onChange={setPeriod}
                options={[
                  { value: "today", label: "Today" },
                  { value: "7d", label: "Last 7 days" },
                ]}
              />
            </>
          }
        />
      </Card>
      {isManager ? (
        <NewSessionSheet open={creating} onOpenChange={setCreating} onCreated={(id) => router.push(`/sessions/${id}`)} />
      ) : null}
    </div>
  );
}
