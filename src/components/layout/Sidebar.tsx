"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronsLeft } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { StatusDot } from "@/components/status/StatusBadge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { navForRole, type NavGroup } from "@/lib/navigation";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { readSidebarCollapsed, writeSidebarCollapsed } from "./sidebar-state";

function isActive(pathname: string | null, href: string) {
  return !!pathname && (pathname === href || pathname.startsWith(`${href}/`));
}

interface NavLinksProps {
  groups: NavGroup[];
  onNavigate?: () => void;
  /** Rail mode supports icon-only collapse with tooltips. */
  rail?: boolean;
}

function PathAwareNavLinks(props: NavLinksProps) {
  return <NavLinksView {...props} pathname={usePathname()} />;
}

/**
 * usePathname suspends while prerendering routes with dynamic params, so the
 * read is isolated here; the fallback is the same nav without a highlight.
 */
export function NavLinks(props: NavLinksProps) {
  return (
    <Suspense fallback={<NavLinksView {...props} pathname={null} />}>
      <PathAwareNavLinks {...props} />
    </Suspense>
  );
}

function NavLinksView({ groups, onNavigate, rail = false, pathname }: NavLinksProps & { pathname: string | null }) {
  return (
    <nav className="flex flex-col gap-4" aria-label="Main">
      {groups.map((group) => (
        <div key={group.label} className="flex flex-col gap-0.5">
          <p
            className={cn(
              "px-3 pb-1 text-[10px] font-semibold tracking-[0.14em] text-sidebar-foreground/55 uppercase",
              rail && "sidebar-label"
            )}
          >
            {group.label}
          </p>
          {group.items.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            const link = (
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex h-9 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.14),inset_0_0_0_1px_rgba(137,214,251,0.28)]"
                    : "text-sidebar-foreground/80 hover:bg-white/8 hover:text-sidebar-foreground"
                )}
              >
                <Icon
                  className={cn("size-4 shrink-0", active ? "text-sidebar-primary" : "text-sidebar-foreground/65")}
                  strokeWidth={2}
                />
                <span className={cn("truncate", rail && "sidebar-label")}>{label}</span>
              </Link>
            );
            if (!rail) return <div key={href}>{link}</div>;
            return (
              <Tooltip key={href}>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right" data-sidebar-tip>
                  {label}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function Sidebar() {
  const { user, realtime } = useStore();
  if (!user) return null;
  const groups = navForRole(user.role);

  return (
    <aside
      className="glass-rail sticky top-3 z-40 m-3 mr-0 hidden h-[calc(100dvh-1.5rem)] w-(--sidebar-width) shrink-0 flex-col overflow-hidden rounded-[1.75rem] text-sidebar-foreground transition-[width] duration-200 md:flex"
    >
      <div className="flex h-16 items-center justify-between gap-2 px-4">
        <BrandLogo size="md" inverted tagline="RemoteScan Ops" wordmarkClassName="sidebar-label" />
      </div>

      <div className="flex-1 overflow-y-auto px-3 pt-1 pb-3">
        <NavLinks groups={groups} rail />
      </div>

      <div className="flex flex-col gap-2 border-t border-sidebar-border p-3">
        <div className="flex items-center gap-2 rounded-xl bg-white/6 px-3 py-2 text-xs">
          <StatusDot
            tone={realtime === "live" ? "success" : realtime === "reconnecting" ? "warning" : "danger"}
            live={realtime === "live"}
          />
          <span className="sidebar-label text-sidebar-foreground/80">
            {realtime === "live" ? "Realtime connected" : realtime === "reconnecting" ? "Reconnecting…" : "Offline"}
          </span>
        </div>
        <button
          type="button"
          onClick={() => writeSidebarCollapsed(!readSidebarCollapsed())}
          className="sidebar-toggle flex h-8 items-center gap-2 rounded-xl px-3 text-xs font-medium text-sidebar-foreground/70 transition-colors hover:bg-white/8 hover:text-sidebar-foreground"
          aria-label="Toggle sidebar"
        >
          <ChevronsLeft className="size-4 shrink-0 transition-transform in-data-[sidebar=collapsed]:rotate-180" />
          <span className="sidebar-label">Collapse</span>
        </button>
      </div>
    </aside>
  );
}
