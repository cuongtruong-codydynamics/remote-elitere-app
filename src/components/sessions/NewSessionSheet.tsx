"use client";

import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { EntitySheet } from "@/components/shared/EntitySheet";
import { ModalityTag } from "@/components/shared/columns";
import { StatusBadge } from "@/components/status/StatusBadge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { scannerBlocker, technologistBlocker } from "@/lib/sessions";
import { CONNECTION_STATUS, SCANNER_STATUS } from "@/lib/status";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

/** Facility → scanner → (optional) technologist, with blockers shown inline. */
export function NewSessionSheet({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreated?: (id: string) => void;
}) {
  const { catalog, facilities, selectedFacilityId, sessionActions, now } = useStore();
  const [facilityId, setFacilityId] = useState("");
  const [scannerId, setScannerId] = useState("");
  const [techId, setTechId] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Reset only on the closed→open transition: `facilities` is rebuilt on
  // every realtime tick, so an effect keyed on it would wipe the choices.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setFacilityId(facilities.some((f) => f.id === selectedFacilityId) ? selectedFacilityId : (facilities[0]?.id ?? ""));
      setScannerId("");
      setTechId("");
      setError(null);
    }
  }

  const scanners = catalog.scanners
    .filter((s) => s.facilityId === facilityId && s.active)
    .map((s) => ({ s, why: scannerBlocker(catalog, s) }))
    .sort((a, b) => Number(!!a.why) - Number(!!b.why));
  const scanner = catalog.scanners.find((s) => s.id === scannerId);
  const techs = scanner
    ? catalog.technologists
        .filter((t) => t.facilityIds.includes(scanner.facilityId) && t.employmentStatus === "active")
        .map((t) => ({ t, why: technologistBlocker(catalog, t, scanner, now) }))
        .sort((a, b) => Number(!!a.why) - Number(!!b.why))
    : [];

  return (
    <EntitySheet
      open={open}
      onOpenChange={onOpenChange}
      title="New scanning session"
      description="Reserve a scanner and optionally assign a technologist. No patient information is recorded."
      submitLabel={techId ? "Create & assign" : "Create open request"}
      dirty={!!scannerId}
      onSubmit={(e) => {
        e.preventDefault();
        const r = sessionActions.create({ scannerId, technologistId: techId || undefined });
        if (!r.ok) {
          setError(r.error);
          return;
        }
        toast.success(techId ? `${r.id} assigned` : `${r.id} requested`);
        onOpenChange(false);
        onCreated?.(r.id);
      }}
    >
      <div className="flex flex-col gap-6">
        <Step n={1} title="Facility">
          <Select
            value={facilityId}
            onValueChange={(v) => {
              setFacilityId(v);
              setScannerId("");
              setTechId("");
            }}
          >
            <SelectTrigger className="w-full" aria-label="Facility">
              <SelectValue placeholder="Select a facility" />
            </SelectTrigger>
            <SelectContent>
              {facilities.map((f) => (
                <SelectItem key={f.id} value={f.id}>
                  {f.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Step>

        <Step n={2} title="Scanner">
          <Choices
            label="Scanner"
            value={scannerId}
            onChange={(v) => {
              setScannerId(v);
              setTechId("");
              setError(null);
            }}
            empty="No active scanners at this facility"
            options={scanners.map(({ s, why }) => ({
              value: s.id,
              disabled: !!why,
              title: (
                <span className="flex items-center gap-2">
                  {s.name} <ModalityTag modality={s.modality} />
                </span>
              ),
              right: why ? (
                <span className="text-xs text-muted-foreground">{why}</span>
              ) : (
                <span className="flex gap-1">
                  <StatusBadge meta={SCANNER_STATUS[s.operationalStatus]} />
                  <StatusBadge meta={CONNECTION_STATUS[s.connectionStatus]} />
                </span>
              ),
            }))}
          />
        </Step>

        {scanner ? (
          <Step n={3} title="Technologist (optional)">
            <Choices
              label="Technologist"
              value={techId}
              onChange={(v) => {
                setTechId(v);
                setError(null);
              }}
              options={[
                {
                  value: "",
                  title: "Leave as open request",
                  right: <span className="text-xs text-muted-foreground">Any eligible technologist can accept</span>,
                },
                ...techs.map(({ t, why }) => ({
                  value: t.id,
                  disabled: !!why,
                  title: `${t.firstName} ${t.lastName}`,
                  right: <span className={cn("text-xs", why ? "text-muted-foreground" : "text-status-success")}>{why ?? "Eligible"}</span>,
                })),
              ]}
            />
          </Step>
        ) : null}

        {error ? (
          <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    </EntitySheet>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="flex items-center gap-2 text-sm font-medium">
        <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
          {n}
        </span>
        {title}
      </h3>
      {children}
    </section>
  );
}

function Choices({
  label,
  value,
  onChange,
  options,
  empty,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; title: ReactNode; right?: ReactNode; disabled?: boolean }[];
  empty?: string;
}) {
  if (options.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-1">
      {options.map((o) => (
        <button
          key={o.value || "none"}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-colors",
            value === o.value ? "border-brand-secondary/60 bg-accent" : "border-border hover:bg-muted",
            o.disabled && "cursor-not-allowed opacity-55 hover:bg-transparent"
          )}
        >
          <span className="font-medium">{o.title}</span>
          {o.right}
        </button>
      ))}
    </div>
  );
}
