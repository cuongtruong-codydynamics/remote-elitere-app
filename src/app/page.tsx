"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";

export default function RootPage() {
  const { user, hydrated } = useStore();
  const router = useRouter();

  useEffect(() => {
    if (!hydrated) return;
    router.replace(user ? "/home" : "/setup");
  }, [hydrated, user, router]);

  return (
    <div className="flex min-h-screen items-center justify-center app-bg">
      <div className="flex flex-col items-center gap-3 glass rounded-2xl px-6 py-5">
        <div className="h-9 w-9 rounded-xl bg-[var(--accent-soft-bg)] border border-[var(--border-strong)] animate-pulse" />
        <p className="text-sm text-[var(--muted)]">Loading Remote Elite…</p>
      </div>
    </div>
  );
}
