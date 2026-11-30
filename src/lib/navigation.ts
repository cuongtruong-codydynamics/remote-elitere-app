import {
  Activity,
  BarChart3,
  Building2,
  CalendarClock,
  ClipboardList,
  LayoutDashboard,
  MonitorPlay,
  ScanLine,
  ScrollText,
  Settings,
  Stethoscope,
  UserCog,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "./types";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: readonly Role[];
  /** Development phase that delivers the module (§17). */
  phase: number;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const ALL: readonly Role[] = ["administrator", "supervisor", "technologist", "facility_user"];

// Role visibility follows the UI plan's permission matrix.
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ALL, phase: 1 },
      {
        href: "/live-operations",
        label: "Live Operations",
        icon: Activity,
        roles: ["administrator", "supervisor", "facility_user"],
        phase: 4,
      },
      {
        href: "/kvm",
        label: "KVM Connections",
        icon: MonitorPlay,
        roles: ["administrator", "supervisor", "technologist"],
        phase: 4,
      },
    ],
  },
  {
    label: "Resources",
    items: [
      { href: "/facilities", label: "Facilities", icon: Building2, roles: ["administrator", "supervisor", "facility_user"], phase: 2 },
      { href: "/scanners", label: "Scanners", icon: ScanLine, roles: ALL, phase: 2 },
      { href: "/technologists", label: "Technologists", icon: Stethoscope, roles: ALL, phase: 2 },
    ],
  },
  {
    label: "Workforce",
    items: [
      {
        href: "/time-tracking",
        label: "Time Tracking",
        icon: CalendarClock,
        roles: ["administrator", "supervisor", "technologist"],
        phase: 3,
      },
      { href: "/sessions", label: "Scanning Sessions", icon: ClipboardList, roles: ALL, phase: 4 },
    ],
  },
  {
    label: "Administration",
    items: [
      { href: "/reports", label: "Reports", icon: BarChart3, roles: ["administrator", "supervisor"], phase: 5 },
      { href: "/users", label: "User Management", icon: UserCog, roles: ["administrator"], phase: 2 },
      { href: "/audit-logs", label: "Audit Logs", icon: ScrollText, roles: ["administrator"], phase: 5 },
      { href: "/settings", label: "Settings", icon: Settings, roles: ["administrator"], phase: 5 },
    ],
  },
];

export function navForRole(role: Role): NavGroup[] {
  return NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => i.roles.includes(role)),
  })).filter((g) => g.items.length > 0);
}

export function findNavItem(pathname: string): NavItem | undefined {
  for (const g of NAV_GROUPS) {
    for (const i of g.items) {
      if (pathname === i.href || pathname.startsWith(`${i.href}/`)) return i;
    }
  }
  return undefined;
}

export function canAccess(role: Role, pathname: string): boolean {
  const item = findNavItem(pathname);
  return item ? item.roles.includes(role) : true;
}

export const ROLE_LABEL: Record<Role, string> = {
  administrator: "Administrator",
  supervisor: "Supervisor",
  technologist: "Technologist",
  facility_user: "Facility User",
};
