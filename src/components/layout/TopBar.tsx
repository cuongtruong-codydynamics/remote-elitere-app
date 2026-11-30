"use client";

import { Bell, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useStore } from "@/lib/store";

export function TopBar() {
  const { user, settings, devices, sessions } = useStore();
  const online = devices.filter((d) => d.status === "online").length;
  const activeSessions = sessions.filter((s) => s.status === "active").length;

  return (
    <header className="sticky top-4 z-30 mx-4 mt-4 mb-0 flex h-14 items-center justify-between rounded-2xl glass px-4 md:px-5">
      <div className="md:hidden">
        <BrandLogo size="sm" />
      </div>

      <div className="hidden md:flex items-center gap-3">
        <div className="inline-flex items-center gap-2 rounded-xl border border-white/60 bg-white/50 px-3 py-1.5 text-xs font-medium text-[var(--foreground)]">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
          Encrypted tunnel
        </div>
        <div className="flex items-center gap-3 text-xs font-medium text-[var(--muted)]">
          <span>
            <span className="font-semibold text-[var(--foreground)]">{online}</span>{" "}
            online
          </span>
          <span className="text-black/20">|</span>
          <span>
            <span className="font-semibold text-[var(--foreground)]">
              {activeSessions}
            </span>{" "}
            sessions
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          className="relative rounded-xl p-2.5 text-[var(--muted)] transition-colors hover:bg-white/50 hover:text-[var(--foreground)]"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {settings.notificationsEnabled ? (
            <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
          ) : null}
        </button>
        <div
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-deep)] text-xs font-semibold text-white"
          title={user?.email}
        >
          {user?.avatarInitial ?? "U"}
        </div>
      </div>
    </header>
  );
}
