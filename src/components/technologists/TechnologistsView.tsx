"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { pick, technologistColumns } from "@/components/shared/columns";
import { DataTable } from "@/components/shared/DataTable";
import { ANY, FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { daysUntil } from "@/lib/format";
import { canManageMasterData } from "@/lib/permissions";
import { EMPLOYMENT_STATUS, TECH_AVAILABILITY } from "@/lib/status";
import { useStore } from "@/lib/store";
import { TechnologistFormSheet } from "./TechnologistFormSheet";

export function TechnologistsView() {
  const { catalog, supervisors, user, changedIds, now, selectedFacilityId } = useStore();
  const router = useRouter();
  const [facility, setFacility] = useState<string>(() =>
    catalog.facilities.some((f) => f.id === selectedFacilityId) ? selectedFacilityId : ANY
  );
  const [modality, setModality] = useState<string>(ANY);
  const [availability, setAvailability] = useState<string>(ANY);
  const [employment, setEmployment] = useState<string>("active");
  const [license, setLicense] = useState<string>(ANY);
  const [creating, setCreating] = useState(false);

  if (!user) return null;
  const canEdit = canManageMasterData(user.role);
  const facilityName = (id: string) => catalog.facilities.find((f) => f.id === id)?.name ?? "";
  const supervisorName = (id: string) => supervisors.find((s) => s.id === id)?.name ?? "—";

  const rows = catalog.technologists.filter((t) => {
    const days = daysUntil(t.licenseExpiresOn, now);
    return (
      (facility === ANY || t.facilityIds.includes(facility)) &&
      (modality === ANY || t.modality === modality) &&
      (availability === ANY || t.availability === availability) &&
      (employment === ANY || t.employmentStatus === employment) &&
      (license === ANY || (license === "expired" ? days < 0 : days >= 0 && days <= 30))
    );
  });

  const expiring = catalog.technologists.filter(
    (t) => t.employmentStatus === "active" && daysUntil(t.licenseExpiresOn, now) <= 30
  ).length;

  return (
    <div className="mx-auto max-w-[1600px]">
      <PageHeader
        title="Technologists"
        description={
          <>
            {catalog.technologists.filter((t) => t.employmentStatus === "active").length} active technologists
            {expiring ? (
              <button
                type="button"
                onClick={() => setLicense("expiring")}
                className="ml-2 font-medium text-status-warning hover:underline"
              >
                · {expiring} license{expiring > 1 ? "s" : ""} need attention
              </button>
            ) : null}
          </>
        }
        actions={
          canEdit ? (
            <Button size="lg" onClick={() => setCreating(true)}>
              <Plus /> Add technologist
            </Button>
          ) : null
        }
      />
      <Card>
        <DataTable
          rows={rows}
          columns={pick(technologistColumns({ facilityName, supervisorName, now }), [
            "name",
            "employeeId",
            "modality",
            "supervisor",
            "license",
            "employment",
            "availability",
            "last",
          ])}
          rowKey={(t) => t.id}
          searchText={(t) => `${t.firstName} ${t.lastName} ${t.employeeId} ${t.email} ${t.certification}`}
          searchPlaceholder="Search name, employee ID, email"
          highlightKeys={changedIds}
          onRowClick={(t) => router.push(`/technologists/${t.id}`)}
          rowMuted={(t) => t.employmentStatus === "terminated"}
          pageSize={10}
          emptyMessage="No technologists match these filters"
          toolbar={
            <>
              {catalog.facilities.length > 1 ? (
                <FilterSelect
                  label="Facility"
                  value={facility}
                  onChange={setFacility}
                  options={catalog.facilities.map((f) => ({ value: f.id, label: f.name }))}
                />
              ) : null}
              <FilterSelect
                label="Modality"
                value={modality}
                onChange={setModality}
                options={[
                  { value: "MRI", label: "MRI" },
                  { value: "CT", label: "CT" },
                ]}
              />
              <FilterSelect
                label="Availability"
                value={availability}
                onChange={setAvailability}
                options={Object.entries(TECH_AVAILABILITY).map(([value, m]) => ({ value, label: m.label }))}
              />
              <FilterSelect
                label="Employment"
                value={employment}
                onChange={setEmployment}
                options={Object.entries(EMPLOYMENT_STATUS).map(([value, m]) => ({ value, label: m.label }))}
              />
              <FilterSelect
                label="License"
                value={license}
                onChange={setLicense}
                options={[
                  { value: "expiring", label: "Expiring ≤ 30 days" },
                  { value: "expired", label: "Expired" },
                ]}
              />
            </>
          }
        />
      </Card>
      {canEdit ? (
        <TechnologistFormSheet
          open={creating}
          onOpenChange={setCreating}
          onSaved={(id) => router.push(`/technologists/${id}`)}
        />
      ) : null}
    </div>
  );
}
