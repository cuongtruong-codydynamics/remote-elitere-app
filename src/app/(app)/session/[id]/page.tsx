"use client";

import { use, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Monitor, PhoneOff, Signal } from "lucide-react";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

export default function SessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { sessions, endSession, hydrated } = useStore();
  const router = useRouter();

  const session = useMemo(
    () => sessions.find((s) => s.id === id),
    [sessions, id]
  );

  useEffect(() => {
    if (hydrated && !session) {
      router.replace("/sessions");
    }
  }, [hydrated, session, router]);

  if (!session) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <p className="text-sm text-[var(--muted)]">Loading session…</p>
      </div>
    );
  }

  const handleEnd = () => {
    endSession(session.id);
    router.push("/sessions");
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3 glass rounded-3xl px-5 py-4">
        <div>
          <p className="mono-label mb-1">Remote session</p>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
            {session.deviceName}
          </h1>
          <div className="mt-2 flex items-center gap-3 text-sm text-[var(--muted)]">
            <Badge status={session.status} />
            <span className="text-xs">
              {new Date(session.startedAt).toLocaleString(undefined, {
                dateStyle: "short",
                timeStyle: "short",
              })}
            </span>
          </div>
        </div>
        {session.status === "active" ? (
          <Button variant="danger" onClick={handleEnd}>
            <PhoneOff className="h-4 w-4" />
            End Session
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => router.push("/devices")}>
            Back to devices
          </Button>
        )}
      </div>

      <div className="relative aspect-video overflow-hidden rounded-[28px] glass-dark">
        <div
          className="absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              "linear-gradient(rgba(79,212,255,0.14) 1px, transparent 1px), linear-gradient(90deg, rgba(79,212,255,0.14) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />
        <div className="relative z-10 flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 text-[var(--accent-bright)] border border-white/15">
            <Monitor className="h-7 w-7" />
          </div>
          <div>
            <p className="text-lg font-semibold tracking-tight text-white">
              {session.status === "active"
                ? "Mock remote desktop stream"
                : "Session ended"}
            </p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-white/60">
              {session.status === "active"
                ? "UI preview only — no real remote stream. End the session when finished."
                : "This session is no longer active."}
            </p>
          </div>
        </div>
        {session.status === "active" ? (
          <div className="absolute bottom-4 left-4 z-10 inline-flex items-center gap-2 rounded-xl bg-white/10 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--mint)] backdrop-blur-md border border-white/10">
            <Signal className="h-3 w-3" />
            Live · mock
          </div>
        ) : null}
        <div className="absolute right-4 top-4 z-10 rounded-xl bg-white/10 px-2.5 py-1 font-mono text-[10px] text-white/55 backdrop-blur-md border border-white/10">
          {session.id.slice(0, 12)}
        </div>
      </div>
    </div>
  );
}
