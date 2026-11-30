"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { EntitySheet } from "@/components/shared/EntitySheet";
import { SelectField, TextField, applyResult } from "@/components/shared/form-fields";
import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { US_TIME_ZONES, facilitySchema, type FacilityInput } from "@/lib/schemas";
import { useStore } from "@/lib/store";
import type { Facility } from "@/lib/types";

const EMPTY: FacilityInput = {
  name: "",
  address: "",
  city: "",
  state: "",
  zipCode: "",
  timeZone: "America/Los_Angeles",
  contactName: "",
  contactPhone: "",
  contactEmail: "",
};

function toInput(f: Facility): FacilityInput {
  const { name, address, city, state, zipCode, timeZone, contactName, contactPhone, contactEmail } = f;
  return { name, address, city, state, zipCode, timeZone, contactName, contactPhone, contactEmail };
}

export function FacilityFormSheet({
  open,
  onOpenChange,
  facility,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Omit to create. */
  facility?: Facility;
  onSaved?: (id: string) => void;
}) {
  const { actions, settings } = useStore();
  const form = useForm<FacilityInput>({ resolver: zodResolver(facilitySchema), defaultValues: EMPTY });

  // Reset to the record each time the sheet opens.
  useEffect(() => {
    if (open) form.reset(facility ? toInput(facility) : { ...EMPTY, timeZone: settings.defaultTimeZone });
    // Keyed on the record id, not the object: realtime ticks replace the
    // object, and re-resetting would wipe in-progress edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, facility?.id]);

  const submit = form.handleSubmit((values) => {
    const result = actions.saveFacility(values, facility?.id);
    if (!applyResult(form, result) || !result.ok) return;
    toast.success(facility ? "Facility updated" : "Facility created");
    onOpenChange(false);
    onSaved?.(result.id);
  });

  return (
    <EntitySheet
      open={open}
      onOpenChange={onOpenChange}
      title={facility ? `Edit ${facility.name}` : "New facility"}
      description="Facility details are visible to everyone assigned to it."
      onSubmit={submit}
      submitting={form.formState.isSubmitting}
      submitLabel={facility ? "Save changes" : "Create facility"}
      dirty={!facility || form.formState.isDirty}
    >
      <div className="flex flex-col gap-7">
        <FieldSet>
          <FieldLegend variant="label">Location</FieldLegend>
          <FieldGroup className="gap-4">
            <TextField form={form} name="name" label="Facility name" placeholder="Bayview Imaging Center" />
            <TextField form={form} name="address" label="Street address" autoComplete="street-address" />
            <div className="grid gap-4 sm:grid-cols-[1fr_6rem_8rem]">
              <TextField form={form} name="city" label="City" />
              <TextField form={form} name="state" label="State" placeholder="CA" maxLength={2} />
              <TextField form={form} name="zipCode" label="ZIP code" inputMode="numeric" />
            </div>
            <SelectField
              form={form}
              name="timeZone"
              label="Time zone"
              options={US_TIME_ZONES}
              description="Attendance and session times display in this zone."
            />
          </FieldGroup>
        </FieldSet>
        <FieldSet>
          <FieldLegend variant="label">Primary contact</FieldLegend>
          <FieldGroup className="gap-4">
            <TextField form={form} name="contactName" label="Contact name" autoComplete="name" />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField form={form} name="contactPhone" label="Phone" type="tel" autoComplete="tel" />
              <TextField form={form} name="contactEmail" label="Email" type="email" autoComplete="email" />
            </div>
          </FieldGroup>
        </FieldSet>
      </div>
    </EntitySheet>
  );
}
