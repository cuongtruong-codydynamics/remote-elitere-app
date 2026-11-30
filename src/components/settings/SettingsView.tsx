"use client";

import { useEffect, useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, type Path } from "react-hook-form";
import { Lock, Plug, Save } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { SelectField, TextField } from "@/components/shared/form-fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { US_TIME_ZONES } from "@/lib/schemas";
import { settingsSchema, toSettingsInput, type SettingsInput } from "@/lib/settings";
import { useStore } from "@/lib/store";

type FormIn = z.input<typeof settingsSchema>;

const LABELS: Record<keyof SettingsInput, string> = {
  lunchPaid: "Lunch is paid",
  paidBreakMinutes: "Paid minutes per break",
  longLunchMinutes: "Long-lunch flag",
  defaultTimeZone: "Default time zone",
  operatingHoursPerDay: "Staffed hours per day",
  kvmDegraded: "Degraded-link alerts",
  correctionReminderHours: "Correction reminder",
  sessionTimeoutMinutes: "Session timeout",
};

export function SettingsView() {
  const { settings, saveSettings, user } = useStore();
  const form = useForm<FormIn, unknown, SettingsInput>({
    resolver: zodResolver(settingsSchema),
    defaultValues: toSettingsInput(settings),
  });
  const [pending, setPending] = useState<SettingsInput | null>(null);

  // Load the saved values once (and after each save).
  useEffect(() => {
    form.reset(toSettingsInput(settings));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);

  if (!user) return null;
  const current = toSettingsInput(settings);
  const changes = pending
    ? (Object.keys(LABELS) as (keyof SettingsInput)[]).filter((k) => String(pending[k]) !== String(current[k]))
    : [];

  const submit = form.handleSubmit((v) => setPending(v));
  const fmt = (k: keyof SettingsInput, v: SettingsInput[keyof SettingsInput]) => {
    if (typeof v === "boolean") return v ? "On" : "Off";
    if (k === "defaultTimeZone") return US_TIME_ZONES.find((t) => t.value === v)?.label ?? String(v);
    if (k === "operatingHoursPerDay" || k === "correctionReminderHours") return `${v} h`;
    return `${v} min`;
  };

  const sw = (name: Path<FormIn>, label: string, description: string) => (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => (
        <Field orientation="horizontal" className="rounded-xl border border-border p-3">
          <div className="flex flex-1 flex-col gap-0.5">
            <FieldLabel htmlFor={`s-${name}`}>{label}</FieldLabel>
            <FieldDescription>{description}</FieldDescription>
          </div>
          <Switch id={`s-${name}`} checked={field.value as boolean} onCheckedChange={field.onChange} />
        </Field>
      )}
    />
  );

  return (
    <form onSubmit={submit} noValidate className="mx-auto flex max-w-4xl flex-col gap-4 pb-24">
      <PageHeader title="Settings" description="System configuration. Every change is recorded in the audit log." />

      <Section title="Attendance policy" description="Used for working-hour totals on timesheets and reports (§10).">
        {sw("lunchPaid", "Lunch is paid", "When off, lunch time is deducted from working hours.")}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            form={form}
            name="paidBreakMinutes"
            label="Paid minutes per break"
            type="number"
            inputMode="numeric"
            description="Break time beyond this is unpaid. 0 = breaks unpaid."
          />
          <TextField
            form={form}
            name="longLunchMinutes"
            label="Flag lunches longer than (min)"
            type="number"
            inputMode="numeric"
            description="Highlighted on supervisor timesheets."
          />
        </div>
      </Section>

      <Section title="Operations">
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            form={form}
            name="defaultTimeZone"
            label="Default time zone"
            options={US_TIME_ZONES}
            description="Pre-selected for new facilities."
          />
          <TextField
            form={form}
            name="operatingHoursPerDay"
            label="Staffed hours per day"
            type="number"
            inputMode="numeric"
            description="Denominator for scanner utilization."
          />
        </div>
      </Section>

      <Section title="Notifications">
        <Locked label="KVM disconnected alerts" note="Always on — a dropped link during an exam is never silenced." />
        {sw("kvmDegraded", "Degraded-link alerts", "Alert when KVM latency exceeds the threshold.")}
        <TextField
          form={form}
          name="correctionReminderHours"
          label="Remind supervisors about pending corrections after (h)"
          type="number"
          inputMode="numeric"
          className="sm:max-w-sm"
        />
      </Section>

      <Section title="Security" description="Identity is provided by Microsoft Entra External ID.">
        <Locked label="Multifactor authentication" note="Required for every user — enforced by Entra." />
        <TextField
          form={form}
          name="sessionTimeoutMinutes"
          label="Sign out after inactivity (min)"
          type="number"
          inputMode="numeric"
          className="sm:max-w-sm"
          description="Users get a one-minute warning first."
        />
      </Section>

      <Section title="KVM providers" description="Vendor-independent IKvmProvider adapters (§8).">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
          <div className="flex items-center gap-3">
            <Plug className="size-4 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">MockKvmProvider</p>
              <p className="text-xs text-muted-foreground">Simulated connections for development and staging.</p>
            </div>
          </div>
          <span className="rounded-md bg-status-success/10 px-2 py-0.5 text-xs font-medium text-status-success">Active</span>
        </div>
        <p className="rounded-xl bg-muted/70 p-3 text-xs text-muted-foreground">
          Vendor adapters are added only after official API documentation is obtained and scanner compatibility is confirmed.
          Production connectivity also requires vendor approval and clinical safety validation.
        </p>
      </Section>

      <div className="glass fixed inset-x-3 bottom-3 z-30 mx-auto flex max-w-4xl items-center justify-between gap-3 rounded-2xl px-4 py-3 md:left-[calc(var(--sidebar-width)+1.5rem)]">
        <p className="text-sm text-muted-foreground">{form.formState.isDirty ? "You have unsaved changes." : "All changes saved."}</p>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" disabled={!form.formState.isDirty} onClick={() => form.reset(current)}>
            Discard
          </Button>
          <Button type="submit" disabled={!form.formState.isDirty}>
            <Save /> Save changes
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={!!pending}
        onOpenChange={(o) => !o && setPending(null)}
        title="Apply these settings?"
        description="Attendance changes recalculate working hours on timesheets and reports immediately."
        actionLabel="Apply"
        onConfirm={() => {
          if (!pending) return;
          const r = saveSettings(pending);
          if (r.ok) toast.success("Settings saved");
          else toast.error(r.error);
          setPending(null);
        }}
      >
        <ul className="flex flex-col gap-1 rounded-xl bg-muted/70 p-3 text-sm">
          {changes.map((k) => (
            <li key={k} className="flex flex-wrap justify-between gap-2">
              <span className="text-muted-foreground">{LABELS[k]}</span>
              <span>
                <span className="line-through opacity-60">{fmt(k, current[k])}</span> → <span className="font-semibold">{fmt(k, pending![k])}</span>
              </span>
            </li>
          ))}
        </ul>
      </ConfirmDialog>
    </form>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-semibold">{title}</CardTitle>
        {description ? <CardDescription className="text-xs">{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{children}</CardContent>
    </Card>
  );
}

function Locked({ label, note }: { label: string; note: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 p-3">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{note}</p>
      </div>
      <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
        <Lock className="size-3.5" /> On
      </span>
    </div>
  );
}
