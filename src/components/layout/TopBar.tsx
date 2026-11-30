"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  ChevronDown,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Search,
  Sun,
} from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "@/components/BrandLogo";
import { StatusDot } from "@/components/status/StatusBadge";
import { useTheme, type ThemePreference } from "@/components/theme/ThemeProvider";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ALL_FACILITIES } from "@/lib/dashboard";
import { navForRole, ROLE_LABEL } from "@/lib/navigation";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { AttendanceWidget } from "./AttendanceWidget";
import { RelativeTime } from "./RelativeTime";
import { NavLinks } from "./Sidebar";

const THEME_ICON = { light: Sun, dark: Moon, system: Monitor } as const;

function FacilitySwitcher() {
  const { facilities, selectedFacilityId, setSelectedFacilityId, user } = useStore();
  const current = facilities.find((f) => f.id === selectedFacilityId);
  const label = current?.name ?? (user?.role === "administrator" ? "All facilities" : "All my facilities");

  if (facilities.length === 1) {
    return (
      <div className="glass flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-medium">
        <Building2 className="size-4 text-muted-foreground" />
        <span className="max-w-48 truncate">{facilities[0].name}</span>
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="glass flex h-9 min-w-0 items-center gap-2 rounded-xl px-3 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Building2 className="size-4 shrink-0 text-muted-foreground" />
          <span className="max-w-48 truncate">{label}</span>
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuLabel>Facility scope</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={current ? current.id : ALL_FACILITIES} onValueChange={setSelectedFacilityId}>
          <DropdownMenuRadioItem value={ALL_FACILITIES}>
            {user?.role === "administrator" ? "All facilities" : "All my facilities"}
          </DropdownMenuRadioItem>
          <DropdownMenuSeparator />
          {facilities.map((f) => (
            <DropdownMenuRadioItem key={f.id} value={f.id}>
              <span className="flex min-w-0 flex-col">
                <span className="truncate">{f.name}</span>
                <span className="text-xs text-muted-foreground">
                  {f.city}, {f.state}
                </span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Notifications() {
  const { data, facilities, now } = useStore();
  const critical = data.alerts.filter((a) => a.severity === "critical").length;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-lg" className="relative rounded-xl" aria-label="Notifications">
          <Bell />
          {data.alerts.length ? (
            <span
              className={cn(
                "absolute top-1.5 right-1.5 size-2 rounded-full ring-2 ring-background",
                critical ? "bg-status-danger" : "bg-status-warning"
              )}
            />
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel>Connection alerts</DropdownMenuLabel>
        {data.alerts.length === 0 ? (
          <p className="px-2 py-4 text-center text-sm text-muted-foreground">No active alerts</p>
        ) : (
          data.alerts.slice(0, 5).map((a) => (
            <DropdownMenuItem key={a.id} className="items-start gap-2.5 py-2">
              <StatusDot
                tone={a.severity === "critical" ? "danger" : a.severity === "warning" ? "warning" : "neutral"}
                className="mt-1.5"
              />
              <span className="flex min-w-0 flex-col">
                <span className="text-sm">{a.message}</span>
                <span className="text-xs text-muted-foreground">
                  {facilities.find((f) => f.id === a.facilityId)?.name} · <RelativeTime iso={a.at} now={now} />
                </span>
              </span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function UserMenu() {
  const { user, signOut } = useStore();
  const { preference, setPreference } = useTheme();
  const router = useRouter();
  if (!user) return null;
  const initials = user.name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2);
  const ThemeIcon = THEME_ICON[preference];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex h-9 items-center gap-2 rounded-xl pr-2 pl-1 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-xs font-semibold text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]">
            {initials}
          </span>
          <span className="hidden text-left leading-tight lg:block">
            <span className="block text-sm font-medium">{user.name}</span>
            <span className="block text-[11px] text-muted-foreground">{ROLE_LABEL[user.role]}</span>
          </span>
          <ChevronDown className="hidden size-3.5 text-muted-foreground lg:block" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="flex flex-col">
          <span className="text-sm font-medium text-foreground">{user.name}</span>
          <span className="text-xs font-normal">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="flex items-center gap-2">
          <ThemeIcon className="size-3.5" /> Appearance
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup value={preference} onValueChange={(v) => setPreference(v as ThemePreference)}>
          <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">System</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onSelect={() => {
            signOut();
            router.replace("/login");
          }}
        >
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function LiveIndicator() {
  const { realtime, lastUpdatedAt, now } = useStore();
  const tone = realtime === "live" ? "success" : realtime === "reconnecting" ? "warning" : "danger";
  return (
    <div
      className="hidden items-center gap-2 rounded-xl px-2.5 text-xs font-medium text-muted-foreground xl:flex"
      title="Realtime connection"
    >
      <StatusDot tone={tone} live={realtime === "live"} />
      {realtime === "live" ? (
        <span>
          Live · updated <RelativeTime iso={new Date(lastUpdatedAt).toISOString()} now={now} />
        </span>
      ) : realtime === "reconnecting" ? (
        "Connecting…"
      ) : (
        "Offline"
      )}
    </div>
  );
}

export function TopBar() {
  const { user } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  if (!user) return null;

  return (
    <header className="glass sticky top-3 z-30 mx-3 mt-3 flex h-14 items-center gap-2 rounded-2xl px-2.5 md:ml-3 md:px-3">
      <Button
        variant="ghost"
        size="icon-lg"
        className="rounded-xl md:hidden"
        aria-label="Open navigation"
        onClick={() => setMobileOpen(true)}
      >
        <Menu />
      </Button>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="glass-rail w-72 border-0 p-0 text-sidebar-foreground">
          <SheetHeader className="px-4 pt-4">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <BrandLogo size="md" inverted tagline="RemoteScan Ops" />
          </SheetHeader>
          <div className="overflow-y-auto px-3 pb-4">
            <NavLinks groups={navForRole(user.role)} onNavigate={() => setMobileOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>

      <FacilitySwitcher />

      <button
        type="button"
        onClick={() => toast("Global search arrives with master data in Phase 2.")}
        className="ml-1 hidden h-9 w-72 items-center whitespace-nowrap gap-2 rounded-xl border border-border bg-muted/60 px-3 text-sm text-muted-foreground transition-colors hover:bg-muted lg:flex"
      >
        <Search className="size-4" />
        <span className="flex-1 truncate text-left">Search facilities, scanners…</span>
        <kbd className="rounded-md border border-border bg-background/60 px-1.5 font-mono text-[10px]">⌘K</kbd>
      </button>

      <div className="ml-auto flex items-center gap-1">
        <LiveIndicator />
        {user.role === "technologist" ? <AttendanceWidget /> : null}
        <Notifications />
        <UserMenu />
      </div>
    </header>
  );
}

