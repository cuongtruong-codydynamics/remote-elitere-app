"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { EntitySheet } from "@/components/shared/EntitySheet";
import { SelectField, TextField, applyResult } from "@/components/shared/form-fields";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { ADJUSTMENT_TARGET_LABEL, type ShiftSummary } from "@/lib/attendance";
import { useStore } from "@/lib/store";
import { formatDayKey, formatTime, utcToZonedInput, zoneAbbr, zonedInputToUtc } from "@/lib/time-zone";

const formSchema = z
  .object({
    target: z.enum(["clock_in", "clock_out", "break_start", "break_end"]),
    breakId: z.string(),
    proposedLocal: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Enter the correct date and time"),
    reason: z.string().trim().min(10, "Explain the correction (at least 10 characters)").max(500),
  })
  .refine((v) => !v.target.startsWith("break") || v.breakId !== "", {
    path: ["breakId"],
    message: "Select the break to correct",
  });
type FormValues = z.infer<typeof formSchema>;

export function CorrectionSheet({
  open,
  onOpenChange,
  summary,
  dayKey,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  summary: ShiftSummary | null;
  dayKey: string;
}) {
  const { requestCorrection, user, now } = useStore();
  const tz = user?.timeZone ?? "UTC";
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { target: "clock_out", breakId: "", proposedLocal: "", reason: "" },
  });
  const target = useWatch({ control: form.control, name: "target" });
  const breakId = useWatch({ control: form.control, name: "breakId" });

  // Missing clock-out is the most common fix, so default to it when relevant.
  useEffect(() => {
    if (!open || !summary) return;
    const t = summary.missingClockOut ? "clock_out" : "clock_in";
    form.reset({
      target: t,
      breakId: "",
      // Start from the shift's date; the effect below swaps in the exact
      // current time when the selected punch has one.
      proposedLocal: utcToZonedInput(summary.eff.clockInAt, tz),
      reason: "",
    });
    // Keyed on the shift id: `summary` is recomputed every realtime tick and
    // must not reset what the user is typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, summary?.eff.shift.id]);

  // Prefill the time field with the current value of whatever is selected.
  useEffect(() => {
    if (!open || !summary) return;
    const b = summary.breaks.find((x) => x.brk.id === breakId);
    const current =
      target === "clock_in"
        ? summary.eff.clockInAt
        : target === "clock_out"
          ? summary.eff.clockOutAt
          : target === "break_start"
            ? b?.startAt
            : b?.endAt;
    if (current) form.setValue("proposedLocal", utcToZonedInput(current, tz));
    // Only when the selection changes — not on every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, breakId, open]);

  if (!summary) return null;

  const submit = form.handleSubmit((v) => {
    const ms = zonedInputToUtc(v.proposedLocal, tz);
    const result = requestCorrection({
      shiftId: summary.eff.shift.id,
      target: v.target,
      breakId: v.target.startsWith("break") ? v.breakId : undefined,
      proposedAt: new Date(ms).toISOString(),
      reason: v.reason,
    });
    // Map the API field name onto this form's field.
    if (!result.ok && result.field === "proposedAt") {
      form.setError("proposedLocal", { message: result.error }, { shouldFocus: true });
      return;
    }
    if (!applyResult(form, result)) return;
    toast.success("Correction sent to your supervisor");
    onOpenChange(false);
  });

  const reasonError = form.getFieldState("reason", form.formState).error?.message;

  return (
    <EntitySheet
      open={open}
      onOpenChange={onOpenChange}
      title="Request a time correction"
      description={`${formatDayKey(dayKey, { weekday: "long", month: "long", day: "numeric" })}. Your original punch is kept; the change applies only once a supervisor approves it.`}
      onSubmit={submit}
      submitting={form.formState.isSubmitting}
      submitLabel="Send for approval"
    >
      <FieldGroup className="gap-5">
        <SelectField
          form={form}
          name="target"
          label="What needs correcting?"
          options={(Object.keys(ADJUSTMENT_TARGET_LABEL) as (keyof typeof ADJUSTMENT_TARGET_LABEL)[]).map((k) => ({
            value: k,
            label: ADJUSTMENT_TARGET_LABEL[k],
            disabled: k.startsWith("break") && summary.breaks.length === 0,
          }))}
        />
        {target.startsWith("break") ? (
          <SelectField
            form={form}
            name="breakId"
            label="Which break?"
            options={summary.breaks.map((b) => ({
              value: b.brk.id,
              label: `${b.brk.kind === "lunch" ? "Lunch" : "Break"} · ${formatTime(b.startAt, tz)}${b.endAt ? `–${formatTime(b.endAt, tz)}` : ""}`,
            }))}
          />
        ) : null}
        <TextField
          form={form}
          name="proposedLocal"
          label={`Correct time (${zoneAbbr(now, tz)})`}
          type="datetime-local"
          description="Enter the time on your local clock. It's stored in UTC."
        />
        <Field data-invalid={!!reasonError}>
          <FieldLabel htmlFor="f-reason">Reason</FieldLabel>
          <Textarea
            id="f-reason"
            rows={4}
            aria-invalid={!!reasonError}
            placeholder="What happened, and how do you know the correct time?"
            {...form.register("reason")}
          />
          {!reasonError ? <FieldDescription>Your supervisor sees this with the request.</FieldDescription> : null}
          <FieldError>{reasonError}</FieldError>
        </Field>
      </FieldGroup>
    </EntitySheet>
  );
}
