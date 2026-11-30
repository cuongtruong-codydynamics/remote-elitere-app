"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Monitor, History, Share2, Settings } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

const nav = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/devices", label: "Devices", icon: Monitor },
  { href: "/sessions", label: "Sessions", icon: History },
  { href: "/sharing", label: "Sharing", icon: Share2 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside
      className="relative hidden md:flex w-60 shrink-0 flex-col m-4 mr-0 overflow-hidden rounded-[28px] text-white"
      style={{
        background: "linear-gradient(180deg, #0a4a6b 0%, #063552 48%, #04263c 100%)",
        border: "1px solid rgba(79, 212, 255, 0.22)",
        boxShadow:
          "inset 0 1px 0 rgba(126, 232, 255, 0.14), 0 14px 36px rgba(4, 20, 32, 0.25)",
      }}
    >
      <div className="flex h-16 items-center px-5">
        <BrandLogo size="md" inverted tagline="Secure remote access" />
      </div>
      <nav className="mt-1 flex flex-1 flex-col gap-1 px-3">
        {nav.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                active
                  ? "bg-[#1290d0]/30 text-white ring-1 ring-[#4fd4ff]/45"
                  : "text-white/90 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? "text-[#4fd4ff]" : "text-white/75"
                }`}
                strokeWidth={2.2}
              />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="mx-3 mb-4 rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-white/70">
          Status
        </p>
        <div className="mt-1.5 flex items-center gap-2 text-xs font-semibold text-[#7dffc8]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#7dffc8] animate-pulse-dot" />
          Network ready
        </div>
      </div>
    </aside>
  );
}
