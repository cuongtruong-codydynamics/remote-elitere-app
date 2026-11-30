"use client";

import { pick, scannerColumns, technologistColumns } from "@/components/shared/columns";
import { DataTable } from "@/components/shared/DataTable";
import { useStore } from "@/lib/store";

export function ScannerStatusTable() {
  const { data, catalog, changedIds, now } = useStore();
  const facilityName = (id: string) => catalog.facilities.find((f) => f.id === id)?.name ?? "—";
  const endpointLabel = (kid: string) => catalog.kvmEndpoints.find((k) => k.id === kid)?.label ?? "";
  const columns = pick(scannerColumns({ facilityName, endpointLabel, now }), ["name", "facility", "modality", "status", "kvm", "last"]);

  return (
    <DataTable
      rows={data.scanners}
      columns={columns}
      rowKey={(s) => s.id}
      searchText={(s) => `${s.name} ${s.manufacturer} ${s.model} ${facilityName(s.facilityId)}`}
      searchPlaceholder="Search scanners"
      highlightKeys={changedIds}
      emptyMessage="No scanners in this facility scope"
      maxHeight="24rem"
    />
  );
}

export function TechnologistAvailabilityTable() {
  const { data, catalog, supervisors, changedIds, now } = useStore();
  const facilityName = (id: string) => catalog.facilities.find((f) => f.id === id)?.name ?? "";
  const supervisorName = (id: string) => supervisors.find((u) => u.id === id)?.name ?? "—";
  const columns = pick(technologistColumns({ facilityName, supervisorName, now }), [
    "name",
    "modality",
    "availability",
    "shift",
    "last",
  ]);

  return (
    <DataTable
      rows={data.technologists}
      columns={columns}
      rowKey={(t) => t.id}
      searchText={(t) => `${t.firstName} ${t.lastName} ${t.modality}`}
      searchPlaceholder="Search technologists"
      highlightKeys={changedIds}
      emptyMessage="No technologists assigned to this scope"
      maxHeight="24rem"
    />
  );
}
