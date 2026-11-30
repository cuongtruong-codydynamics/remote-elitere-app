"use client";

import { useState } from "react";
import { Share2, Trash2, UserPlus } from "lucide-react";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/Button";
import { ShareModal } from "@/components/sharing/ShareModal";

export default function SharingPage() {
  const { shares, revokeShare } = useStore();
  const [open, setOpen] = useState(false);

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mono-label mb-2">Access control</p>
          <h1 className="text-3xl font-semibold tracking-tight text-[var(--foreground)]">
            Sharing
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Invite teammates to view or control your devices.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <UserPlus className="h-4 w-4" />
          Invite
        </Button>
      </div>

      {shares.length === 0 ? (
        <div className="rounded-[28px] glass-strong px-4 py-14 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft-bg)] text-[var(--accent)] border border-[var(--accent)]/25">
            <Share2 className="h-6 w-6" />
          </div>
          <p className="mt-4 text-sm font-semibold text-[var(--foreground)]">
            No shares yet
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Share a device so a teammate can connect.
          </p>
          <Button className="mt-5" onClick={() => setOpen(true)}>
            Share access
          </Button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {shares.map((share) => (
            <div
              key={share.id}
              className="flex flex-wrap items-center gap-3 rounded-2xl glass px-4 py-3.5"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--bg-deep)] text-sm font-semibold text-white">
                {share.email.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[var(--foreground)]">
                  {share.email}
                </p>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  {share.deviceName} ·{" "}
                  {share.permission === "control"
                    ? "Full control"
                    : "View only"}
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => revokeShare(share.id)}
                aria-label="Revoke access"
              >
                <Trash2 className="h-4 w-4" />
                Revoke
              </Button>
            </div>
          ))}
        </div>
      )}

      <ShareModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
