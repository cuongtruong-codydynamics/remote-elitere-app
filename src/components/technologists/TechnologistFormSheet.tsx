"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { EntitySheet } from "@/components/shared/EntitySheet";
import { ChecklistField, SelectField, TextField, applyResult } from "@/components/shared/form-fields";
import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { technologistSchema, type TechnologistInput } from "@/lib/schemas";
import { EMPLOYMENT_STATUS } from "@/lib/status";
import { useStore } from "@/lib/store";
import type { Technologist } from "@/lib/types";

const EMPTY: TechnologistInput = {
  employeeId: "",
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  modality: "MRI",
  certification: "",
  licenseNumber: "",
  licenseState: "",
  licenseExpiresOn: "",
  supervisorId: "",
  facilityIds: [],
  employmentStatus: "active",
};

function toInput(t: Technologist): TechnologistInput {
  return {
    employeeId: t.employeeId,
    firstName: t.firstName,
    lastName: t.lastName,
    email: t.email,
    phone: t.phone,
    modality: t.modality,
    certification: t.certification,
    licenseNumber: t.licenseNumber,
    licenseState: t.licenseState,
    licenseExpiresOn: t.licenseExpiresOn,
    supervisorId: t.supervisorId,
    facilityIds: t.facilityIds,
    employmentStatus: t.employmentStatus,
  };
}

export function TechnologistFormSheet({
  open,
  onOpenChange,
  technologist,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  technologist?: Technologist;
  onSaved?: (id: string) => void;
}) {
  const { actions, catalog, supervisors } = useStore();
  const form = useForm<TechnologistInput>({ resolver: zodResolver(technologistSchema), defaultValues: EMPTY });

  useEffect(() => {
    if (open) form.reset(technologist ? toInput(technologist) : EMPTY);
    // Keyed on the record id, not the object: realtime ticks replace the
    // object, and re-resetting would wipe in-progress edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, technologist?.id]);

  const submit = form.handleSubmit((values) => {
    const result = actions.saveTechnologist(values, technologist?.id);
    if (!applyResult(form, result) || !result.ok) return;
    toast.success(technologist ? "Technologist updated" : "Technologist added");
    onOpenChange(false);
    onSaved?.(result.id);
  });

  const supervisorOptions = supervisors
    .filter((s) => s.active || s.id === technologist?.supervisorId)
    .map((s) => ({ value: s.id, label: s.active ? s.name : `${s.name} (inactive)` }));

  return (
    <EntitySheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        technologist ? `Edit ${technologist.firstName} ${technologist.lastName}` : "Add technologist"
      }
      description="Profile, licensure and facility assignments."
      onSubmit={submit}
      submitting={form.formState.isSubmitting}
      submitLabel={technologist ? "Save changes" : "Add technologist"}
      dirty={!technologist || form.formState.isDirty}
    >
      <div className="flex flex-col gap-7">
        <FieldSet>
          <FieldLegend variant="label">Profile</FieldLegend>
          <FieldGroup className="gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField form={form} name="firstName" label="First name" autoComplete="given-name" />
              <TextField form={form} name="lastName" label="Last name" autoComplete="family-name" />
              <TextField form={form} name="employeeId" label="Employee ID" placeholder="EMP-1051" />
              <SelectField
                form={form}
                name="employmentStatus"
                label="Employment status"
                options={Object.entries(EMPLOYMENT_STATUS).map(([value, m]) => ({ value, label: m.label }))}
              />
              <TextField form={form} name="email" label="Email" type="email" autoComplete="email" />
              <TextField form={form} name="phone" label="Phone" type="tel" autoComplete="tel" />
            </div>
          </FieldGroup>
        </FieldSet>

        <FieldSet>
          <FieldLegend variant="label">Credentials</FieldLegend>
          <FieldGroup className="gap-4">
            <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
              <SelectField
                form={form}
                name="modality"
                label="Modality"
                options={[
                  { value: "MRI", label: "MRI" },
                  { value: "CT", label: "CT" },
                ]}
              />
              <TextField form={form} name="certification" label="Certification" placeholder="ARRT (R)(MR)" />
            </div>
            <div className="grid gap-4 sm:grid-cols-[1fr_6rem_10rem]">
              <TextField form={form} name="licenseNumber" label="License number" />
              <TextField form={form} name="licenseState" label="State" placeholder="CA" maxLength={2} />
              <TextField form={form} name="licenseExpiresOn" label="Expires on" type="date" />
            </div>
          </FieldGroup>
        </FieldSet>

        <FieldSet>
          <FieldLegend variant="label">Assignments</FieldLegend>
          <FieldGroup className="gap-4">
            <SelectField form={form} name="supervisorId" label="Supervisor" options={supervisorOptions} />
            <ChecklistField
              form={form}
              name="facilityIds"
              label="Facilities"
              description="The technologist can only see scanners and KVM connections at these facilities."
              options={catalog.facilities
                .filter((f) => f.active)
                .map((f) => ({ value: f.id, label: f.name, hint: `${f.city}, ${f.state}` }))}
            />
          </FieldGroup>
        </FieldSet>
      </div>
    </EntitySheet>
  );
}
