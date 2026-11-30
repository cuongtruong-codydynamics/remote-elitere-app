"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Monitor, Share2, Settings } from "lucide-react";

const nav = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/devices", label: "Devices", icon: Monitor },
  { href: "/sharing", label: "Sharing", icon: Share2 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="md:hidden fixed bottom-4 inset-x-4 z-40 rounded-2xl glass-strong pb-[env(safe-area-inset-bottom)]">
      <div className="flex h-14 items-stretch justify-around px-1">
        {nav.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-1 flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors ${
                active ? "text-[var(--accent)]" : "text-[var(--foreground)]"
              }`}
            >
              <Icon className="h-5 w-5" />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
