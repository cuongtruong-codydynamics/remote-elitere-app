"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { ANY, FilterSelect } from "@/components/shared/FilterSelect";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/status/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { timeZoneLabel } from "@/lib/format";
import { canManageMasterData } from "@/lib/permissions";
import { recordStatus } from "@/lib/status";
import { useStore } from "@/lib/store";
import type { Facility } from "@/lib/types";
import { FacilityFormSheet } from "./FacilityFormSheet";

export function FacilitiesView() {
  const { catalog, user } = useStore();
  const router = useRouter();
  const [status, setStatus] = useState<string>("active");
  const [state, setState] = useState<string>(ANY);
  const [creating, setCreating] = useState(false);

  const stateOptions = useMemo(
    () => [...new Set(catalog.facilities.map((f) => f.state))].sort().map((s) => ({ value: s, label: s })),
    [catalog.facilities]
  );

  const counts = useMemo(() => {
    const m = new Map<string, { scanners: number; techs: number }>();
    for (const f of catalog.facilities) {
      m.set(f.id, {
        scanners: catalog.scanners.filter((s) => s.facilityId === f.id && s.active).length,
        techs: catalog.technologists.filter((t) => t.facilityIds.includes(f.id) && t.employmentStatus !== "terminated").length,
      });
    }
    return m;
  }, [catalog]);

  if (!user) return null;
  const canEdit = canManageMasterData(user.role);

  const rows = catalog.facilities.filter(
    (f) =>
      (status === ANY || (status === "active") === f.active) && (state === ANY || f.state === state)
  );

  const columns: Column<Facility>[] = [
    {
      key: "name",
      header: "Facility",
      sortValue: (f) => f.name,
      cell: (f) => (
        <div className="min-w-0">
          <p className="font-medium">{f.name}</p>
          <p className="text-xs text-muted-foreground">
            {f.address}, {f.city}, {f.state} {f.zipCode}
          </p>
        </div>
      ),
    },
    {
      key: "tz",
      header: "Time zone",
      sortValue: (f) => timeZoneLabel(f.timeZone),
      cell: (f) => <span className="text-muted-foreground">{timeZoneLabel(f.timeZone)}</span>,
      className: "hidden lg:table-cell",
    },
    {
      key: "contact",
      header: "Contact",
      sortValue: (f) => f.contactName,
      cell: (f) => (
        <div className="text-sm">
          <p>{f.contactName}</p>
          <p className="text-xs text-muted-foreground">{f.contactPhone}</p>
        </div>
      ),
      className: "hidden md:table-cell",
    },
    {
      key: "scanners",
      header: "Scanners",
      sortValue: (f) => counts.get(f.id)?.scanners ?? 0,
      cell: (f) => <span className="tabular">{counts.get(f.id)?.scanners ?? 0}</span>,
      className: "text-right",
    },
    {
      key: "techs",
      header: "Technologists",
      sortValue: (f) => counts.get(f.id)?.techs ?? 0,
      cell: (f) => <span className="tabular">{counts.get(f.id)?.techs ?? 0}</span>,
      className: "hidden sm:table-cell text-right",
    },
    {
      key: "status",
      header: "Status",
      sortValue: (f) => (f.active ? 0 : 1),
      cell: (f) => <StatusBadge meta={recordStatus(f.active)} />,
    },
  ];

  return (
    <div className="mx-auto max-w-[1600px]">
      <PageHeader
        title="Facilities"
        description={`${catalog.facilities.filter((f) => f.active).length} active imaging facilities`}
        actions={
          canEdit ? (
            <Button size="lg" onClick={() => setCreating(true)}>
              <Plus /> New facility
            </Button>
          ) : null
        }
      />
      <Card>
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(f) => f.id}
          searchText={(f) => `${f.name} ${f.city} ${f.state} ${f.zipCode} ${f.contactName}`}
          searchPlaceholder="Search facilities"
          onRowClick={(f) => router.push(`/facilities/${f.id}`)}
          rowMuted={(f) => !f.active}
          pageSize={10}
          emptyMessage="No facilities match these filters"
          toolbar={
            <>
              <FilterSelect
                label="Status"
                value={status}
                onChange={setStatus}
                options={[
                  { value: "active", label: "Active" },
                  { value: "inactive", label: "Inactive" },
                ]}
              />
              <FilterSelect label="State" value={state} onChange={setState} options={stateOptions} />
            </>
          }
        />
      </Card>
      {canEdit ? (
        <FacilityFormSheet
          open={creating}
          onOpenChange={setCreating}
          onSaved={(id) => router.push(`/facilities/${id}`)}
        />
      ) : null}
    </div>
  );
}
