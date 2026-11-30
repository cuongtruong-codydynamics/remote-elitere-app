"use client";

import Link from "next/link";
import { ArrowUpRight, Monitor, Plus, Users, type LucideIcon } from "lucide-react";

interface QuickActionsProps {
  onAddDevice: () => void;
}

type Action =
  | {
      key: string;
      title: string;
      description: string;
      icon: LucideIcon;
      href: string;
      primary?: boolean;
    }
  | {
      key: string;
      title: string;
      description: string;
      icon: LucideIcon;
      onClick: true;
    };

const actions: Action[] = [
  {
    key: "access",
    title: "Access a Device",
    description: "Connect to a computer remotely",
    icon: Monitor,
    href: "/devices",
    primary: true,
  },
  {
    key: "add",
    title: "Add a Device",
    description: "Set up a new computer for access",
    icon: Plus,
    onClick: true,
  },
  {
    key: "share",
    title: "Share Access",
    description: "Give access to a teammate",
    icon: Users,
    href: "/sharing",
  },
];

export function QuickActions({ onAddDevice }: QuickActionsProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {actions.map((action, index) => {
        const Icon = action.icon;
        const isPrimary = "primary" in action && action.primary;
        const delay =
          index === 0
            ? "animate-fade-up"
            : index === 1
              ? "animate-fade-up-delay-1"
              : "animate-fade-up-delay-2";
        const className = `group flex flex-col gap-4 rounded-3xl p-5 transition-all duration-200 hover:-translate-y-0.5 ${delay} ${
          isPrimary ? "glass-accent" : "glass hover:bg-white/70"
        }`;

        const content = (
          <>
            <div className="flex items-start justify-between">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                  isPrimary
                    ? "bg-[var(--accent)] text-white"
                    : "bg-white/70 text-[var(--muted)] border border-white/80"
                }`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <ArrowUpRight
                className={`h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                  isPrimary ? "text-[var(--accent)]" : "text-[var(--muted-2)]"
                }`}
              />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-[var(--foreground)]">
                {action.title}
              </p>
              <p className="mt-1 text-xs font-medium leading-relaxed text-[var(--muted)]">
                {action.description}
              </p>
            </div>
          </>
        );

        if ("onClick" in action) {
          return (
            <button
              key={action.key}
              type="button"
              onClick={onAddDevice}
              className={`${className} text-left`}
            >
              {content}
            </button>
          );
        }

        return (
          <Link key={action.key} href={action.href} className={className}>
            {content}
          </Link>
        );
      })}
    </div>
  );
}
