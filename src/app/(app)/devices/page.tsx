"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useStore } from "@/lib/store";
import { DeviceRow } from "@/components/devices/DeviceRow";
import { AddDeviceModal } from "@/components/devices/AddDeviceModal";
import { Button } from "@/components/ui/Button";

type Filter = "all" | "online" | "offline";

export default function DevicesPage() {
  const { devices } = useStore();
  const [addOpen, setAddOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");

  const filtered = useMemo(() => {
    if (filter === "all") return devices;
    return devices.filter((d) => d.status === filter);
  }, [devices, filter]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mono-label mb-2">Inventory</p>
          <h1 className="text-3xl font-semibold tracking-tight text-[var(--foreground)]">
            Devices
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Manage computers available for remote access.
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Device
        </Button>
      </div>

      <div className="flex rounded-2xl glass p-1 md:hidden">
        <span className="flex flex-1 items-center justify-center rounded-xl bg-[var(--accent-soft-bg)] py-2 text-sm font-medium text-[var(--accent)]">
          Devices
        </span>
        <Link
          href="/sessions"
          className="flex flex-1 items-center justify-center rounded-xl py-2 text-sm font-medium text-[var(--muted)]"
        >
          Sessions
        </Link>
      </div>

      <div className="flex gap-2">
        {(["all", "online", "offline"] as Filter[]).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
              filter === f
                ? "bg-[var(--accent)] text-white"
                : "glass text-[var(--muted)] hover:bg-white/70"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-white/70 bg-white/40 px-4 py-10 text-center text-sm text-[var(--muted)]">
            No devices match this filter.
          </p>
        ) : (
          filtered.map((device) => (
            <DeviceRow key={device.id} device={device} />
          ))
        )}
      </div>

      <AddDeviceModal open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  );
}
