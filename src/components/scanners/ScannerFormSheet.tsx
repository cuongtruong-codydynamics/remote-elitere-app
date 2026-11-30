"use client";

import { useEffect, useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { EntitySheet } from "@/components/shared/EntitySheet";
import { SelectField, TextField, applyResult } from "@/components/shared/form-fields";
import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { SCANNER_STATUSES, scannerSchema, type ScannerInput } from "@/lib/schemas";
import { SCANNER_STATUS } from "@/lib/status";
import { useStore } from "@/lib/store";
import type { Scanner } from "@/lib/types";

// Radix Select can't hold "" — use a sentinel for "no endpoint".
const NO_KVM = "none";

function toForm(s?: Scanner, defaultFacilityId = ""): ScannerInput {
  if (!s) {
    return {
      facilityId: defaultFacilityId,
      name: "",
      modality: "MRI",
      manufacturer: "",
      model: "",
      serialNumber: "",
      softwareVersion: "",
      kvmEndpointId: NO_KVM,
      operationalStatus: "unknown",
    };
  }
  const { facilityId, name, modality, manufacturer, model, serialNumber, softwareVersion, kvmEndpointId, operationalStatus } = s;
  return {
    facilityId,
    name,
    modality,
    manufacturer,
    model,
    serialNumber,
    softwareVersion,
    kvmEndpointId: kvmEndpointId || NO_KVM,
    operationalStatus,
  };
}

export function ScannerFormSheet({
  open,
  onOpenChange,
  scanner,
  defaultFacilityId,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scanner?: Scanner;
  defaultFacilityId?: string;
  onSaved?: (id: string) => void;
}) {
  const { actions, catalog } = useStore();
  const form = useForm<ScannerInput>({ resolver: zodResolver(scannerSchema), defaultValues: toForm() });

  useEffect(() => {
    if (open) form.reset(toForm(scanner, defaultFacilityId));
    // Keyed on the record id, not the object: realtime ticks replace the
    // object, and re-resetting would wipe in-progress edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, scanner?.id, defaultFacilityId]);

  const facilityOptions = catalog.facilities
    .filter((f) => f.active || f.id === scanner?.facilityId)
    .map((f) => ({ value: f.id, label: f.active ? f.name : `${f.name} (inactive)`, disabled: !f.active }));

  // Endpoints held by another active scanner can't be reassigned (§8: no
  // conflicting assignments) — show who holds them.
  const kvmOptions = useMemo(
    () => [
      { value: NO_KVM, label: "Not linked" },
      ...catalog.kvmEndpoints.filter((k) => k.active).map((k) => {
        const holder = catalog.scanners.find((s) => s.active && s.kvmEndpointId === k.id && s.id !== scanner?.id);
        return {
          value: k.id,
          label: holder ? `${k.label} — linked to ${holder.name}` : `${k.label} · ${k.provider} provider`,
          disabled: !!holder,
        };
      }),
    ],
    [catalog.scanners, catalog.kvmEndpoints, scanner?.id]
  );

  const submit = form.handleSubmit((values) => {
    const result = actions.saveScanner(
      { ...values, kvmEndpointId: values.kvmEndpointId === NO_KVM ? "" : values.kvmEndpointId },
      scanner?.id
    );
    if (!applyResult(form, result) || !result.ok) return;
    toast.success(scanner ? "Scanner updated" : "Scanner registered");
    onOpenChange(false);
    onSaved?.(result.id);
  });

  return (
    <EntitySheet
      open={open}
      onOpenChange={onOpenChange}
      title={scanner ? `Edit ${scanner.name}` : "Register scanner"}
      description="Scanner inventory record. Clinical control always stays in the vendor system."
      onSubmit={submit}
      submitting={form.formState.isSubmitting}
      submitLabel={scanner ? "Save changes" : "Register scanner"}
      dirty={!scanner || form.formState.isDirty}
    >
      <div className="flex flex-col gap-7">
        <FieldSet>
          <FieldLegend variant="label">Identity</FieldLegend>
          <FieldGroup className="gap-4">
            <SelectField form={form} name="facilityId" label="Facility" options={facilityOptions} />
            <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
              <TextField form={form} name="name" label="Scanner name" placeholder="MRI-1 Bayview" />
              <SelectField
                form={form}
                name="modality"
                label="Modality"
                options={[
                  { value: "MRI", label: "MRI" },
                  { value: "CT", label: "CT" },
                ]}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField form={form} name="manufacturer" label="Manufacturer" placeholder="Siemens" />
              <TextField form={form} name="model" label="Model" placeholder="MAGNETOM Vida 3T" />
              <TextField form={form} name="serialNumber" label="Serial number" />
              <TextField form={form} name="softwareVersion" label="Software version" />
            </div>
          </FieldGroup>
        </FieldSet>
        <FieldSet>
          <FieldLegend variant="label">Connectivity & status</FieldLegend>
          <FieldGroup className="gap-4">
            <SelectField
              form={form}
              name="kvmEndpointId"
              label="KVM endpoint"
              options={kvmOptions}
              description="Each endpoint can be linked to one active scanner."
            />
            <SelectField
              form={form}
              name="operationalStatus"
              label="Operational status"
              options={SCANNER_STATUSES.map((s) => ({ value: s, label: SCANNER_STATUS[s].label }))}
            />
          </FieldGroup>
        </FieldSet>
      </div>
    </EntitySheet>
  );
}
