"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EntitySheet } from "@/components/shared/EntitySheet";
import { ChecklistField, SelectField, TextField, applyResult } from "@/components/shared/form-fields";
import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { ROLE_LABEL } from "@/lib/navigation";
import { userSchema, type UserInput } from "@/lib/schemas";
import { useStore } from "@/lib/store";
import type { ManagedUser } from "@/lib/types";

const EMPTY: UserInput = { name: "", email: "", role: "facility_user", facilityIds: [] };

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

export function UserFormSheet({
  open,
  onOpenChange,
  managed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  managed?: ManagedUser;
}) {
  const { actions, catalog, user } = useStore();
  const form = useForm<UserInput>({ resolver: zodResolver(userSchema), defaultValues: EMPTY });
  const role = useWatch({ control: form.control, name: "role" });
  // Permission changes are confirmed before they're applied (§3, §16).
  const [pending, setPending] = useState<UserInput | null>(null);

  useEffect(() => {
    if (open) {
      form.reset(
        managed
          ? { name: managed.name, email: managed.email, role: managed.role, facilityIds: managed.facilityIds }
          : EMPTY
      );
    }
    // Keyed on the id so a re-created object doesn't wipe in-progress edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, managed?.id]);

  const facilityName = (id: string) => catalog.facilities.find((f) => f.id === id)?.name ?? id;

  const save = (values: UserInput) => {
    const result = actions.saveUser(values, managed?.id);
    setPending(null);
    if (!applyResult(form, result)) return;
    toast.success(managed ? "Access updated" : "Invitation sent");
    onOpenChange(false);
  };

  const submit = form.handleSubmit((values) => {
    const accessChanged =
      managed &&
      (values.role !== managed.role ||
        (values.role !== "administrator" && !sameSet(values.facilityIds, managed.facilityIds)));
    if (accessChanged) setPending(values);
    else save(values);
  });

  const isSelf = managed?.id === user?.id;

  return (
    <>
      <EntitySheet
        open={open}
        onOpenChange={onOpenChange}
        title={managed ? `Edit ${managed.name}` : "Invite user"}
        description={
          managed
            ? "Changes to role or facility access take effect at the user's next request."
            : "The user receives an invitation to sign in with their organization account and enroll in MFA."
        }
        onSubmit={submit}
        submitting={form.formState.isSubmitting}
        submitLabel={managed ? "Save changes" : "Send invitation"}
        dirty={!managed || form.formState.isDirty}
      >
        <div className="flex flex-col gap-7">
          <FieldSet>
            <FieldLegend variant="label">User</FieldLegend>
            <FieldGroup className="gap-4">
              <TextField form={form} name="name" label="Full name" autoComplete="name" />
              <TextField
                form={form}
                name="email"
                label="Work email"
                type="email"
                autoComplete="email"
                description={managed ? "Changing the email re-links the sign-in identity." : undefined}
              />
            </FieldGroup>
          </FieldSet>
          <FieldSet>
            <FieldLegend variant="label">Access</FieldLegend>
            <FieldGroup className="gap-4">
              <SelectField
                form={form}
                name="role"
                label="Role"
                options={Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label, disabled: isSelf }))}
                description={isSelf ? "You can't change your own role." : roleHint(role)}
              />
              {role !== "administrator" ? (
                <ChecklistField
                  form={form}
                  name="facilityIds"
                  label="Facility access"
                  description="Data from other facilities is never shown to this user."
                  options={catalog.facilities
                    .filter((f) => f.active)
                    .map((f) => ({ value: f.id, label: f.name, hint: `${f.city}, ${f.state}` }))}
                />
              ) : (
                <p className="rounded-xl bg-muted/70 p-3 text-sm text-muted-foreground">
                  Administrators can access every facility.
                </p>
              )}
            </FieldGroup>
          </FieldSet>
        </div>
      </EntitySheet>

      {managed && pending ? (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && setPending(null)}
          title={`Change access for ${managed.name}?`}
          description="Review the permission change. It's recorded in the audit log."
          actionLabel="Apply change"
          onConfirm={() => save(pending)}
        >
          <dl className="grid gap-2 rounded-xl bg-muted/70 p-3 text-sm">
            {pending.role !== managed.role ? (
              <div className="flex flex-wrap gap-1">
                <dt className="text-muted-foreground">Role:</dt>
                <dd>
                  {ROLE_LABEL[managed.role]} → <span className="font-semibold">{ROLE_LABEL[pending.role]}</span>
                </dd>
              </div>
            ) : null}
            {pending.role !== "administrator" && !sameSet(pending.facilityIds, managed.facilityIds) ? (
              <>
                {pending.facilityIds.filter((f) => !managed.facilityIds.includes(f)).length ? (
                  <div className="flex flex-wrap gap-1">
                    <dt className="text-status-success">Grant:</dt>
                    <dd>
                      {pending.facilityIds
                        .filter((f) => !managed.facilityIds.includes(f))
                        .map(facilityName)
                        .join(", ")}
                    </dd>
                  </div>
                ) : null}
                {managed.facilityIds.filter((f) => !pending.facilityIds.includes(f)).length ? (
                  <div className="flex flex-wrap gap-1">
                    <dt className="text-status-danger">Revoke:</dt>
                    <dd>
                      {managed.facilityIds
                        .filter((f) => !pending.facilityIds.includes(f))
                        .map(facilityName)
                        .join(", ")}
                    </dd>
                  </div>
                ) : null}
              </>
            ) : null}
          </dl>
        </ConfirmDialog>
      ) : null}
    </>
  );
}

function roleHint(role: UserInput["role"]) {
  switch (role) {
    case "administrator":
      return "Full access to all facilities, users and configuration.";
    case "supervisor":
      return "Monitors assigned facilities and approves timesheet corrections.";
    case "technologist":
      return "Clocks in/out and accesses authorized scanners. Link a technologist profile in Technologists.";
    case "facility_user":
      return "Read-only view of their facility's scanners and sessions.";
  }
}
