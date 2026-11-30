"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Laptop,
  Monitor,
  Server,
  MoreHorizontal,
  ScreenShare,
} from "lucide-react";
import type { Device } from "@/lib/types";
import { useStore } from "@/lib/store";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";

const osIcon = {
  macos: Laptop,
  windows: Monitor,
  linux: Server,
};

interface DeviceRowProps {
  device: Device;
}

export function DeviceRow({ device }: DeviceRowProps) {
  const { startSession, renameDevice, removeDevice } = useStore();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [name, setName] = useState(device.name);
  const menuRef = useRef<HTMLDivElement>(null);
  const Icon = osIcon[device.os];

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [menuOpen]);

  const handleConnect = () => {
    const session = startSession(device.id);
    if (session) router.push(`/session/${session.id}`);
  };

  return (
    <>
      <div className="group flex items-center gap-3 rounded-2xl glass px-3 py-3.5 sm:px-4 transition-all hover:bg-white/70">
        <div
          className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
            device.status === "online"
              ? "bg-[var(--accent-soft-bg)] text-[var(--accent)] border border-[var(--accent)]/25"
              : "bg-white/60 text-[var(--muted)] border border-white/70"
          }`}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold tracking-tight text-[var(--foreground)]">
            {device.name}
          </p>
          <div className="mt-0.5 flex items-center gap-2">
            <Badge status={device.status} />
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
              {device.os}
            </span>
          </div>
        </div>
        <Button
          size="sm"
          disabled={device.status !== "online"}
          onClick={handleConnect}
          className="shrink-0"
        >
          <ScreenShare className="h-3.5 w-3.5" />
          Connect
        </Button>
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            aria-label="Device options"
            onClick={() => setMenuOpen((v) => !v)}
            className="rounded-xl p-2 text-[var(--muted)] transition-colors hover:bg-black/5 hover:text-[var(--foreground)]"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
          {menuOpen ? (
            <div className="absolute right-0 top-full z-20 mt-1 w-40 overflow-hidden rounded-2xl glass-strong py-1">
              <button
                type="button"
                className="block w-full px-3.5 py-2 text-left text-sm text-[var(--foreground)] hover:bg-black/5"
                onClick={() => {
                  setMenuOpen(false);
                  setName(device.name);
                  setRenameOpen(true);
                }}
              >
                Rename
              </button>
              <button
                type="button"
                className="block w-full px-3.5 py-2 text-left text-sm text-[var(--danger)] hover:bg-black/5"
                onClick={() => {
                  setMenuOpen(false);
                  removeDevice(device.id);
                }}
              >
                Remove
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <Modal
        open={renameOpen}
        onClose={() => setRenameOpen(false)}
        title="Rename device"
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            renameDevice(device.id, name);
            setRenameOpen(false);
          }}
        >
          <Input
            label="Device name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setRenameOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
