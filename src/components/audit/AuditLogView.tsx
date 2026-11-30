"use client";

import { useState } from "react";
import { Download, Lock, ShieldAlert, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { ANY, FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ACTION_LABEL, ENTITY_LABEL, canonical, verifyChain, type ChainResult } from "@/lib/audit";
import { downloadCsv, toCsv } from "@/lib/csv";
import { formatDateTime } from "@/lib/format";
import { useStore } from "@/lib/store";
import { dayKey } from "@/lib/time-zone";
import type { AuditAction, AuditEntityType, AuditEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

const ACTION_TONE: Partial<Record<AuditAction, string>> = {
  deactivate: "text-status-danger bg-status-danger/10",
  reject: "text-status-danger bg-status-danger/10",
  fail: "text-status-danger bg-status-danger/10",
  cancel: "text-status-warning bg-status-warning/12",
  approve: "text-status-success bg-status-success/10",
  reactivate: "text-status-success bg-status-success/10",
  create: "text-status-info bg-status-info/10",
  launch: "text-status-info bg-status-info/10",
};

function ActionTag({ action }: { action: AuditAction }) {
  const short: Record<AuditAction, string> = { ...ACTION_LABEL, launch: "Remote launch", sign_in: "Sign in", sign_out: "Sign out" };
  return (
    <span className={cn("inline-flex rounded-md px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", ACTION_TONE[action] ?? "bg-muted text-foreground")}>
      {short[action]}
    </span>
  );
}

export function AuditLogView() {
  const { user, catalog, now } = useStore();
  const [actor, setActor] = useState<string>(ANY);
  const [action, setAction] = useState<string>(ANY);
  const [entity, setEntity] = useState<string>(ANY);
  const [period, setPeriod] = useState<string>("7d");
  const [open, setOpen] = useState<AuditEntry | null>(null);
  const [check, setCheck] = useState<ChainResult | null>(null);
  if (!user) return null;
  const tz = user.timeZone;
  const log = catalog.audit;

  const actors = [...new Map(log.map((e) => [e.actorId, e.actorName])).entries()].map(([value, label]) => ({ value, label }));
  const rows = log.filter(
    (e) =>
      (actor === ANY || e.actorId === actor) &&
      (action === ANY || e.action === action) &&
      (entity === ANY || e.entityType === entity) &&
      (period === ANY || (period === "today" ? dayKey(e.at, tz) === dayKey(now, tz) : now - Date.parse(e.at) < 7 * 86_400_000))
  );

  const columns: Column<AuditEntry>[] = [
    { key: "seq", header: "#", sortValue: (e) => e.seq, cell: (e) => <span className="tabular font-mono text-xs text-muted-foreground">{e.seq}</span> },
    { key: "at", header: "Time", sortValue: (e) => e.at, cell: (e) => <span className="text-xs whitespace-nowrap">{formatDateTime(e.at, tz)}</span> },
    {
      key: "actor",
      header: "Actor",
      sortValue: (e) => e.actorName,
      cell: (e) => (
        <div>
          <p className="text-sm">{e.actorName}</p>
          <p className="font-mono text-[10px] text-muted-foreground">{e.ipAddress}</p>
        </div>
      ),
    },
    { key: "action", header: "Action", sortValue: (e) => e.action, cell: (e) => <ActionTag action={e.action} /> },
    {
      key: "entity",
      header: "Entity",
      sortValue: (e) => `${e.entityType} ${e.entityLabel}`,
      cell: (e) => (
        <div>
          <p className="text-sm">{e.entityLabel}</p>
          <p className="text-[10px] text-muted-foreground capitalize">{ENTITY_LABEL[e.entityType]}</p>
        </div>
      ),
      className: "hidden md:table-cell",
    },
    { key: "summary", header: "Details", cell: (e) => <span className="line-clamp-2 text-xs text-muted-foreground">{e.summary}</span>, className: "hidden lg:table-cell" },
  ];

  const verify = () => {
    const r = verifyChain(log);
    setCheck(r);
    if (r.ok) toast.success(`Integrity verified — ${r.count} records`);
    else toast.error(`Chain broken at record #${r.brokenSeq}`);
  };

  const exportCsv = () => {
    downloadCsv(
      `remotescan-audit-${dayKey(now, tz)}.csv`,
      toCsv(
        ["Seq", "Time (UTC)", "Actor", "Actor ID", "IP", "Action", "Entity type", "Entity ID", "Entity", "Summary", "Before", "After", "Prev hash", "Hash"],
        rows.map((e) => [
          e.seq,
          e.at,
          e.actorName,
          e.actorId,
          e.ipAddress,
          e.action,
          e.entityType,
          e.entityId,
          e.entityLabel,
          e.summary,
          e.before ? canonical(e.before) : "",
          e.after ? canonical(e.after) : "",
          e.prevHash,
          e.hash,
        ])
      )
    );
    toast.success("Audit log exported");
  };

  return (
    <div className="mx-auto max-w-[1600px]">
      <PageHeader
        title="Audit Logs"
        description={
          <span className="inline-flex items-center gap-1.5">
            <Lock className="size-3.5" /> Append-only security and administrative events · {log.length} records
          </span>
        }
        actions={
          <>
            <Button variant="outline" size="lg" onClick={exportCsv} disabled={!rows.length}>
              <Download /> Export CSV
            </Button>
            <Button size="lg" onClick={verify}>
              <ShieldCheck /> Verify integrity
            </Button>
          </>
        }
      />

      {check ? (
        <div
          role="status"
          className={cn(
            "mb-4 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm",
            check.ok ? "border-status-success/30 bg-status-success/10" : "border-status-danger/30 bg-status-danger/10"
          )}
        >
          {check.ok ? <ShieldCheck className="mt-0.5 size-4 text-status-success" /> : <ShieldAlert className="mt-0.5 size-4 text-status-danger" />}
          <div>
            <p className="font-medium">
              {check.ok ? `Hash chain intact — all ${check.count} records verified.` : `Hash chain broken at record #${check.brokenSeq}.`}
            </p>
            <p className="text-xs text-muted-foreground">
              {check.ok
                ? "Each record's hash covers its content and the previous record's hash, so any edit or deletion would be detected."
                : `${check.reason}. Escalate to the security team.`}
            </p>
          </div>
        </div>
      ) : null}

      <Card>
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(e) => e.id}
          searchText={(e) => `${e.summary} ${e.entityLabel} ${e.actorName} ${e.entityId}`}
          searchPlaceholder="Search details, entity, actor"
          onRowClick={setOpen}
          pageSize={20}
          emptyMessage="No audit events match these filters"
          toolbar={
            <>
              <FilterSelect label="Actor" value={actor} onChange={setActor} options={actors} />
              <FilterSelect
                label="Action"
                value={action}
                onChange={setAction}
                options={(Object.keys(ACTION_LABEL) as AuditAction[]).map((a) => ({ value: a, label: ACTION_LABEL[a].replace(" for", "") }))}
              />
              <FilterSelect
                label="Entity"
                value={entity}
                onChange={setEntity}
                options={(Object.keys(ENTITY_LABEL) as AuditEntityType[]).map((k) => ({
                  value: k as string,
                  label: k === "auth" ? "sign-in / sign-out" : ENTITY_LABEL[k],
                }))}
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

      <Sheet open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <SheetContent className="w-full gap-0 overflow-y-auto p-0 sm:max-w-xl">
          {open ? (
            <>
              <SheetHeader className="border-b border-border px-6 pt-5 pb-4">
                <SheetTitle className="flex items-center gap-2 text-lg font-semibold">
                  <ActionTag action={open.action} /> {open.entityLabel}
                </SheetTitle>
                <SheetDescription>{open.summary}</SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-5 px-6 py-5 text-sm">
                <dl className="grid grid-cols-2 gap-3">
                  {[
                    ["Record", `#${open.seq}`],
                    ["Time", formatDateTime(open.at, tz)],
                    ["Actor", `${open.actorName} (${open.actorId})`],
                    ["IP address", open.ipAddress],
                    ["Entity", `${ENTITY_LABEL[open.entityType]} · ${open.entityId}`],
                    ["Stored (UTC)", open.at],
                  ].map(([k, v]) => (
                    <div key={k} className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{k}</dt>
                      <dd className="font-medium break-words">{v}</dd>
                    </div>
                  ))}
                </dl>
                {open.before || open.after ? (
                  <section>
                    <h3 className="mb-2 text-sm font-semibold">Changes</h3>
                    <div className="overflow-x-auto rounded-xl border border-border">
                      <table className="w-full text-xs">
                        <thead className="bg-muted/60 text-left text-muted-foreground">
                          <tr>
                            <th className="px-3 py-2 font-medium">Field</th>
                            <th className="px-3 py-2 font-medium">Before</th>
                            <th className="px-3 py-2 font-medium">After</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[...new Set([...Object.keys(open.before ?? {}), ...Object.keys(open.after ?? {})])].map((k) => (
                            <tr key={k} className="border-t border-border align-top">
                              <td className="px-3 py-2 font-mono [overflow-wrap:anywhere]">{k}</td>
                              <td className="px-3 py-2 font-mono [overflow-wrap:anywhere] text-status-danger">
                                {open.before && k in open.before ? fmt(open.before[k]) : "—"}
                              </td>
                              <td className="px-3 py-2 font-mono [overflow-wrap:anywhere] text-status-success">
                                {open.after && k in open.after ? fmt(open.after[k]) : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                ) : null}
                <section className="rounded-xl bg-muted/70 p-3">
                  <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold">
                    <Lock className="size-3.5" /> Integrity
                  </h3>
                  <dl className="grid gap-1 font-mono text-[11px]">
                    <div className="flex gap-2">
                      <dt className="w-20 text-muted-foreground">prev hash</dt>
                      <dd className="break-all">{open.prevHash}</dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="w-20 text-muted-foreground">hash</dt>
                      <dd className="break-all">{open.hash}</dd>
                    </div>
                  </dl>
                  <p className="mt-2 text-[11px] text-muted-foreground">Audit records can&apos;t be edited or deleted from the application.</p>
                </section>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function fmt(v: unknown): string {
  if (v === undefined) return "—";
  if (typeof v === "string") return v;
  return canonical(v);
}
