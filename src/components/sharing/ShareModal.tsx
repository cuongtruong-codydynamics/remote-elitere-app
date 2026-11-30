"use client";

import { useState } from "react";
import type { SharePermission } from "@/lib/types";
import { useStore } from "@/lib/store";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  defaultDeviceId?: string;
}

export function ShareModal({ open, onClose, defaultDeviceId }: ShareModalProps) {
  return (
    <Modal open={open} onClose={onClose} title="Share access">
      {open ? (
        <ShareForm
          key={defaultDeviceId ?? "share"}
          defaultDeviceId={defaultDeviceId}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}

function ShareForm({
  defaultDeviceId,
  onClose,
}: {
  defaultDeviceId?: string;
  onClose: () => void;
}) {
  const { devices, addShare } = useStore();
  const [deviceId, setDeviceId] = useState(
    defaultDeviceId || devices[0]?.id || ""
  );
  const [email, setEmail] = useState("");
  const [permission, setPermission] = useState<SharePermission>("control");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const result = addShare(deviceId, email, permission);
    if (!result.ok) {
      setError(result.error || "Could not share.");
      return;
    }
    onClose();
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-[var(--muted)]">Device</label>
        <select
          value={deviceId}
          onChange={(e) => setDeviceId(e.target.value)}
          className="h-11 rounded-xl border border-white/80 bg-white/55 px-3.5 text-sm text-[var(--foreground)] outline-none backdrop-blur-md transition focus:border-[var(--accent)] focus:bg-white/75 focus:ring-2 focus:ring-[var(--accent)]/20"
        >
          {devices.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>
      <Input
        label="Teammate email"
        type="email"
        placeholder="colleague@company.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={error}
        autoFocus
      />
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-[var(--muted)]">
          Permission
        </label>
        <select
          value={permission}
          onChange={(e) => setPermission(e.target.value as SharePermission)}
          className="h-11 rounded-xl border border-white/80 bg-white/55 px-3.5 text-sm text-[var(--foreground)] outline-none backdrop-blur-md transition focus:border-[var(--accent)] focus:bg-white/75 focus:ring-2 focus:ring-[var(--accent)]/20"
        >
          <option value="view">View only</option>
          <option value="control">Full control</option>
        </select>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={!email.trim() || !deviceId}>
          Invite
        </Button>
      </div>
    </form>
  );
}
