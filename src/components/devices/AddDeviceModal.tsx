"use client";

import { useState } from "react";
import type { Device } from "@/lib/types";
import { useStore } from "@/lib/store";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

interface AddDeviceModalProps {
  open: boolean;
  onClose: () => void;
}

export function AddDeviceModal({ open, onClose }: AddDeviceModalProps) {
  const { addDevice } = useStore();
  const [name, setName] = useState("");
  const [os, setOs] = useState<Device["os"]>("macos");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addDevice(name, os);
    setName("");
    setOs("macos");
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Add a device">
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <Input
          label="Device name"
          placeholder="e.g. Studio Mac"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-[var(--muted)]">
            Operating system
          </label>
          <select
            value={os}
            onChange={(e) => setOs(e.target.value as Device["os"])}
            className="h-11 rounded-xl border border-white/80 bg-white/55 px-3.5 text-sm text-[var(--foreground)] outline-none backdrop-blur-md transition focus:border-[var(--accent)] focus:bg-white/75 focus:ring-2 focus:ring-[var(--accent)]/20"
          >
            <option value="macos">macOS</option>
            <option value="windows">Windows</option>
            <option value="linux">Linux</option>
          </select>
        </div>
        <p className="text-xs text-[var(--muted)]">
          In this mock app, the device is marked online immediately so you can
          connect right away.
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!name.trim()}>
            Add device
          </Button>
        </div>
      </form>
    </Modal>
  );
}
