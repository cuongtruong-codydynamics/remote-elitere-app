"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { EntitySheet } from "@/components/shared/EntitySheet";
import { SelectField, TextField, applyResult } from "@/components/shared/form-fields";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { kvmEndpointSchema, type KvmEndpointInput } from "@/lib/schemas";
import { useStore } from "@/lib/store";
import type { KvmEndpoint } from "@/lib/types";

const NONE = "none";

export function KvmEndpointSheet({
  open,
  onOpenChange,
  endpoint,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  endpoint?: KvmEndpoint;
  onSaved?: (id: string) => void;
}) {
  const { actions, catalog } = useStore();
  const form = useForm<KvmEndpointInput>({
    resolver: zodResolver(kvmEndpointSchema),
    defaultValues: { label: "", provider: "Mock", supportsPreview: true, scannerId: NONE, notes: "" },
  });
  const linked = endpoint ? catalog.scanners.find((s) => s.kvmEndpointId === endpoint.id) : undefined;

  useEffect(() => {
    if (!open) return;
    const next = catalog.kvmEndpoints.length + 1;
    form.reset(
      endpoint
        ? { label: endpoint.label, provider: "Mock", supportsPreview: endpoint.supportsPreview, scannerId: linked?.id ?? NONE, notes: endpoint.notes }
        : { label: `KVM-${String(next).padStart(3, "0")}`, provider: "Mock", supportsPreview: true, scannerId: NONE, notes: "" }
    );
    // Keyed on the id so realtime ticks don't reset in-progress edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, endpoint?.id]);

  const scannerOptions = [
    { value: NONE, label: linked ? `Keep linked to ${linked.name}` : "Leave unlinked" },
    ...catalog.scanners
      .filter((s) => s.active && !s.kvmEndpointId)
      .map((s) => ({ value: s.id, label: `${s.name} · ${catalog.facilities.find((f) => f.id === s.facilityId)?.name ?? ""}` })),
  ];

  const submit = form.handleSubmit((v) => {
    const r = actions.saveKvmEndpoint({ ...v, scannerId: v.scannerId === NONE ? "" : v.scannerId }, endpoint?.id);
    if (!applyResult(form, r) || !r.ok) return;
    toast.success(endpoint ? "Endpoint updated" : "Endpoint registered");
    onOpenChange(false);
    onSaved?.(r.id);
  });

  return (
    <EntitySheet
      open={open}
      onOpenChange={onOpenChange}
      title={endpoint ? `Edit ${endpoint.label}` : "Register KVM endpoint"}
      description="Vendor-independent endpoint metadata. Connections are made through the IKvmProvider adapter."
      onSubmit={submit}
      submitting={form.formState.isSubmitting}
      submitLabel={endpoint ? "Save changes" : "Register endpoint"}
      dirty={!endpoint || form.formState.isDirty}
    >
      <FieldGroup className="gap-5">
        <TextField form={form} name="label" label="Endpoint label" placeholder="KVM-017" />
        <SelectField
          form={form}
          name="provider"
          label="Provider"
          options={[{ value: "Mock", label: "MockKvmProvider (simulated)" }]}
          description="Vendor adapters are added only after official API documentation and compatibility approval."
        />
        <Controller
          control={form.control}
          name="supportsPreview"
          render={({ field }) => (
            <Field orientation="horizontal" className="rounded-xl border border-border p-3">
              <div className="flex flex-1 flex-col gap-0.5">
                <FieldLabel htmlFor="f-preview">Vendor screen preview</FieldLabel>
                <FieldDescription>Only enable if the vendor provides an authorized preview feed.</FieldDescription>
              </div>
              <Switch id="f-preview" checked={field.value} onCheckedChange={field.onChange} />
            </Field>
          )}
        />
        <SelectField
          form={form}
          name="scannerId"
          label="Linked scanner"
          options={scannerOptions}
          description="Only active scanners without an endpoint are listed. To move an endpoint, edit the scanner."
        />
        <TextField form={form} name="notes" label="Notes" placeholder="Location, rack, contact…" />
        <p className="flex gap-2 rounded-xl bg-muted/70 p-3 text-xs text-muted-foreground">
          <KeyRound className="mt-px size-3.5 shrink-0" />
          Connection credentials are managed in Azure Key Vault by the platform team and are never entered or stored here.
        </p>
      </FieldGroup>
    </EntitySheet>
  );
}
