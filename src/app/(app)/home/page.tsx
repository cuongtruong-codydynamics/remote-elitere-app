"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useStore } from "@/lib/store";
import { QuickActions } from "@/components/home/QuickActions";
import { DeviceRow } from "@/components/devices/DeviceRow";
import { AddDeviceModal } from "@/components/devices/AddDeviceModal";

export default function HomePage() {
  const { user, devices } = useStore();
  const [addOpen, setAddOpen] = useState(false);
  const firstName = user?.name?.split(" ")[0];

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="animate-fade-up">
        <p className="mono-label mb-2">Dashboard</p>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--foreground)] sm:text-[2.15rem]">
          Welcome{firstName ? `, ${firstName}` : ""}
        </h1>
        <p className="mt-2 max-w-xl text-sm font-medium leading-relaxed text-[var(--muted)]">
          Secure remote access to your computers — connect, share, and manage
          devices from one place.
        </p>
      </div>

      <QuickActions onAddDevice={() => setAddOpen(true)} />

      <section className="animate-fade-up-delay-2">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[var(--foreground)]">
              Your Devices
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[var(--muted)]">
              {devices.length} device{devices.length === 1 ? "" : "s"} registered
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl glass px-3 py-2 text-sm font-medium text-[var(--accent)] transition-colors hover:bg-white/70"
          >
            <Plus className="h-4 w-4" />
            Add Device
          </button>
        </div>
        <div className="space-y-2.5">
          {devices.length === 0 ? (
            <p className="rounded-3xl border border-dashed border-white/70 bg-white/40 px-4 py-10 text-center text-sm text-[var(--muted)] backdrop-blur-md">
              No devices yet.{" "}
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="font-medium text-[var(--accent)] hover:underline"
              >
                Add your first device
              </button>
            </p>
          ) : (
            devices.map((device) => (
              <DeviceRow key={device.id} device={device} />
            ))
          )}
        </div>
        <p className="mt-4 text-center text-xs text-[var(--muted)] md:hidden">
          <Link href="/sessions" className="hover:text-[var(--accent)]">
            View sessions →
          </Link>
        </p>
      </section>

      <AddDeviceModal open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  );
}
