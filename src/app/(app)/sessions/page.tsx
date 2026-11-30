"use client";

import { useRouter } from "next/navigation";
import { History, PhoneOff, ScreenShare } from "lucide-react";
import { useStore } from "@/lib/store";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

export default function SessionsPage() {
  const { sessions, endSession, devices, startSession } = useStore();
  const router = useRouter();

  const active = sessions.filter((s) => s.status === "active");
  const past = sessions.filter((s) => s.status === "ended");

  const reconnect = (deviceId: string) => {
    const device = devices.find((d) => d.id === deviceId);
    if (!device || device.status !== "online") return;
    const session = startSession(deviceId);
    if (session) router.push(`/session/${session.id}`);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8 animate-fade-up">
      <div>
        <p className="mono-label mb-2">History</p>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--foreground)]">
          Sessions
        </h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Active and past remote connections.
        </p>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-[var(--foreground)]">
          Active ({active.length})
        </h2>
        {active.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-white/70 bg-white/40 px-4 py-8 text-center text-sm text-[var(--muted)]">
            No active sessions. Connect to a device from Home or Devices.
          </p>
        ) : (
          <div className="space-y-2.5">
            {active.map((session) => (
              <div
                key={session.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl glass px-4 py-3.5"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-soft-bg)] text-[var(--accent)] border border-[var(--accent)]/25">
                  <History className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold tracking-tight text-[var(--foreground)]">
                    {session.deviceName}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    <Badge status="active" />
                    <span className="text-xs text-[var(--muted)]">
                      {new Date(session.startedAt).toLocaleString()}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => router.push(`/session/${session.id}`)}
                  >
                    Open
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => endSession(session.id)}
                  >
                    <PhoneOff className="h-3.5 w-3.5" />
                    End
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-[var(--foreground)]">
          Past ({past.length})
        </h2>
        {past.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No past sessions yet.</p>
        ) : (
          <div className="space-y-2.5">
            {past.map((session) => (
              <div
                key={session.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl glass px-4 py-3.5"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/60 text-[var(--muted)] border border-white/70">
                  <History className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold tracking-tight text-[var(--foreground)]">
                    {session.deviceName}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    <Badge status="ended" />
                    <span className="text-xs text-[var(--muted)]">
                      {session.endedAt
                        ? new Date(session.endedAt).toLocaleString()
                        : ""}
                    </span>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={
                    devices.find((d) => d.id === session.deviceId)?.status !==
                    "online"
                  }
                  onClick={() => reconnect(session.deviceId)}
                >
                  <ScreenShare className="h-3.5 w-3.5" />
                  Reconnect
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
