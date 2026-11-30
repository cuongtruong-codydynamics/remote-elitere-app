"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/Button";

export default function SettingsPage() {
  const { user, settings, updateSettings, logout } = useStore();
  const router = useRouter();

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 animate-fade-up">
      <div>
        <p className="mono-label mb-2">Preferences</p>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--foreground)]">
          Settings
        </h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Profile and preferences for this mock app.
        </p>
      </div>

      <section className="rounded-3xl glass p-5">
        <h2 className="text-sm font-semibold text-[var(--foreground)]">Profile</h2>
        <div className="mt-4 flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--bg-deep)] text-lg font-semibold text-white">
            {user?.avatarInitial}
          </div>
          <div>
            <p className="font-semibold tracking-tight text-[var(--foreground)]">
              {user?.name}
            </p>
            <p className="text-sm text-[var(--muted)]">{user?.email}</p>
          </div>
        </div>
      </section>

      <section className="rounded-3xl glass p-5">
        <h2 className="text-sm font-semibold text-[var(--foreground)]">
          Notifications
        </h2>
        <label className="mt-4 flex cursor-pointer items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[var(--foreground)]">
              Enable notifications
            </p>
            <p className="mt-0.5 text-xs text-[var(--muted)]">
              Show the unread indicator on the bell icon.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.notificationsEnabled}
            onClick={() =>
              updateSettings({
                notificationsEnabled: !settings.notificationsEnabled,
              })
            }
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
              settings.notificationsEnabled
                ? "bg-[var(--accent)]"
                : "bg-black/10 border border-black/10"
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                settings.notificationsEnabled ? "translate-x-5" : ""
              }`}
            />
          </button>
        </label>
      </section>

      <section className="rounded-3xl glass p-5">
        <h2 className="text-sm font-semibold text-[var(--foreground)]">Session</h2>
        <p className="mt-1 text-xs text-[var(--muted)]">
          Data is stored locally in your browser (localStorage).
        </p>
        <Button variant="danger" className="mt-4" onClick={handleLogout}>
          <LogOut className="h-4 w-4" />
          Log out
        </Button>
      </section>
    </div>
  );
}
