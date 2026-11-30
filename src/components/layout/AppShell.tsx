"use client";

import { Suspense, useEffect, useRef, type ReactNode } from "react";
import { toast } from "sonner";
import { usePathname, useRouter } from "next/navigation";
import { ShieldAlert, WifiOff } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { canAccess } from "@/lib/navigation";
import { useStore } from "@/lib/store";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh">
      <div className="glass-rail m-3 mr-0 hidden h-[calc(100dvh-1.5rem)] w-(--sidebar-width) rounded-[1.75rem] md:block" />
      <div className="flex flex-1 flex-col gap-4 p-3">
        <Skeleton className="h-14 rounded-2xl" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, hydrated, realtime } = useStore();
  const router = useRouter();
  useIdleSignOut();

  // Mock auth guard; replaced by Entra External ID + proxy in Phase 1 backend work.
  useEffect(() => {
    if (hydrated && !user) router.replace("/login");
  }, [hydrated, user, router]);

  // Children must stay in the tree before hydration so Next can validate the
  // segment for instant navigation; client views render nothing until then.
  if (!hydrated || !user) {
    return (
      <>
        <ShellSkeleton />
        <div hidden>{children}</div>
      </>
    );
  }

  return (
    <div className="flex min-h-dvh">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        {realtime === "offline" ? (
          <div
            role="status"
            className="mx-3 mt-3 flex items-center gap-2 rounded-xl border border-status-warning/30 bg-status-warning/10 px-4 py-2 text-sm text-status-warning md:ml-3"
          >
            <WifiOff className="size-4" />
            Connection lost — reconnecting. Statuses may be out of date.
          </div>
        ) : null}
        <main className="flex-1 px-3 py-5 md:pr-3 md:pl-3 lg:px-5">
          {/* Route read isolated in Suspense: it suspends on dynamic-param routes. */}
          <Suspense fallback={<Skeleton className="mx-auto h-64 max-w-6xl rounded-2xl" />}>
            <RouteGuard>{children}</RouteGuard>
          </Suspense>
        </main>
      </div>
    </div>
  );
}

function RouteGuard({ children }: { children: ReactNode }) {
  const { user } = useStore();
  const pathname = usePathname();
  if (user && !canAccess(user.role, pathname)) {
    return (
      <div className="glass mx-auto mt-16 flex max-w-md flex-col items-center gap-3 rounded-3xl p-8 text-center">
        <ShieldAlert className="size-8 text-status-danger" />
        <h1 className="text-lg font-semibold">Access restricted</h1>
        <p className="text-sm text-muted-foreground">
          Your role doesn&apos;t have access to this module. Contact an administrator if you need it.
        </p>
      </div>
    );
  }
  return <>{children}</>;
}

/**
 * Session expiration (§16): sign out after the configured inactivity window,
 * with a one-minute warning. Entra enforces token lifetime server-side too.
 */
function useIdleSignOut() {
  const { user, settings, signOut } = useStore();
  const router = useRouter();
  const last = useRef(0);
  const warned = useRef(false);
  const timeoutMs = settings.security.sessionTimeoutMinutes * 60_000;

  useEffect(() => {
    if (!user) return;
    last.current = Date.now();
    warned.current = false;
    const bump = () => {
      last.current = Date.now();
      warned.current = false;
    };
    const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const timer = setInterval(() => {
      const idle = Date.now() - last.current;
      if (idle >= timeoutMs) {
        clearInterval(timer);
        signOut("timeout");
        toast("Signed out after inactivity", { description: "Sign in again to continue." });
        router.replace("/login");
      } else if (idle >= timeoutMs - 60_000 && !warned.current) {
        warned.current = true;
        toast.warning("You'll be signed out in 1 minute due to inactivity.");
      }
    }, 15_000);
    return () => {
      clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, bump));
    };
  }, [user, timeoutMs, signOut, router]);
}
