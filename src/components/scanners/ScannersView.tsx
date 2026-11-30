"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { pick, scannerColumns } from "@/components/shared/columns";
import { DataTable } from "@/components/shared/DataTable";
import { ANY, FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SCANNER_STATUSES } from "@/lib/schemas";
import { canManageMasterData } from "@/lib/permissions";
import { CONNECTION_STATUS, SCANNER_STATUS } from "@/lib/status";
import { useStore } from "@/lib/store";
import { ScannerFormSheet } from "./ScannerFormSheet";

export function ScannersView() {
  const { catalog, user, changedIds, now, selectedFacilityId } = useStore();
  const router = useRouter();
  // Start from the top-bar facility scope when one is selected.
  const [facility, setFacility] = useState<string>(() =>
    catalog.facilities.some((f) => f.id === selectedFacilityId) ? selectedFacilityId : ANY
  );
  const [modality, setModality] = useState<string>(ANY);
  const [status, setStatus] = useState<string>(ANY);
  const [connection, setConnection] = useState<string>(ANY);
  const [record, setRecord] = useState<string>("active");
  const [creating, setCreating] = useState(false);

  if (!user) return null;
  const canEdit = canManageMasterData(user.role);
  const facilityName = (id: string) => catalog.facilities.find((f) => f.id === id)?.name ?? "—";
  const endpointLabel = (kid: string) => catalog.kvmEndpoints.find((k) => k.id === kid)?.label ?? "";

  const rows = catalog.scanners.filter(
    (s) =>
      (facility === ANY || s.facilityId === facility) &&
      (modality === ANY || s.modality === modality) &&
      (status === ANY || s.operationalStatus === status) &&
      (connection === ANY || s.connectionStatus === connection) &&
      (record === ANY || (record === "active") === s.active)
  );

  const isTech = user.role === "technologist";

  return (
    <div className="mx-auto max-w-[1600px]">
      <PageHeader
        title={isTech ? "My scanners" : "Scanners"}
        description={
          isTech
            ? "Scanners at the facilities you're assigned to"
            : `${catalog.scanners.filter((s) => s.active).length} active scanners across ${catalog.facilities.filter((f) => f.active).length} facilities`
        }
        actions={
          canEdit ? (
            <Button size="lg" onClick={() => setCreating(true)}>
              <Plus /> Register scanner
            </Button>
          ) : null
        }
      />
      <Card>
        <DataTable
          rows={rows}
          columns={pick(scannerColumns({ facilityName, endpointLabel, now }), [
            "name",
            "facility",
            "modality",
            "serial",
            "kvm",
            "status",
            "active",
            "last",
          ])}
          rowKey={(s) => s.id}
          searchText={(s) => `${s.name} ${s.manufacturer} ${s.model} ${s.serialNumber} ${facilityName(s.facilityId)}`}
          searchPlaceholder="Search name, model, serial"
          highlightKeys={changedIds}
          onRowClick={(s) => router.push(`/scanners/${s.id}`)}
          rowMuted={(s) => !s.active}
          pageSize={10}
          emptyMessage="No scanners match these filters"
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
                label="Status"
                value={status}
                onChange={setStatus}
                options={SCANNER_STATUSES.map((s) => ({ value: s, label: SCANNER_STATUS[s].label }))}
              />
              <FilterSelect
                label="KVM"
                value={connection}
                onChange={setConnection}
                options={Object.entries(CONNECTION_STATUS).map(([value, m]) => ({ value, label: m.label }))}
              />
              {canEdit ? (
                <FilterSelect
                  label="Record"
                  value={record}
                  onChange={setRecord}
                  options={[
                    { value: "active", label: "Active" },
                    { value: "inactive", label: "Inactive" },
                  ]}
                />
              ) : null}
            </>
          }
        />
      </Card>
      {canEdit ? (
        <ScannerFormSheet
          open={creating}
          onOpenChange={setCreating}
          defaultFacilityId={facility !== ANY ? facility : undefined}
          onSaved={(id) => router.push(`/scanners/${id}`)}
        />
      ) : null}
    </div>
  );
}
