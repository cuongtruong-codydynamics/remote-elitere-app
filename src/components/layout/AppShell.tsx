"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { BottomNav } from "./BottomNav";

export function AppShell({ children }: { children: ReactNode }) {
  const { user, hydrated } = useStore();
  const router = useRouter();

  useEffect(() => {
    if (hydrated && !user) {
      router.replace("/login");
    }
  }, [hydrated, user, router]);

  if (!hydrated || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center app-bg">
        <div className="flex flex-col items-center gap-3 glass-strong rounded-2xl px-6 py-5">
          <div className="h-9 w-9 rounded-xl bg-[var(--accent-soft-bg)] border border-[var(--border-strong)] animate-pulse" />
          <p className="text-sm text-[var(--muted)]">Loading…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen app-bg">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="flex-1 overflow-y-auto px-4 py-5 pb-28 md:px-6 md:pb-8">
          {children}
        </main>
        <BottomNav />
      </div>
    </div>
  );
}
