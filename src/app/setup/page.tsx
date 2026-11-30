"use client";

import Link from "next/link";
import {
  CheckCircle2,
  Laptop,
  Monitor,
  Server,
  Wifi,
  UserRound,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/Button";

export default function SetupPage() {
  return (
    <div className="min-h-screen app-bg">
      <div className="mx-auto flex min-h-screen max-w-lg flex-col px-5 py-8 sm:justify-center">
        <div className="mb-8 animate-fade-up">
          <BrandLogo size="md" tagline="Secure remote access" />
        </div>

        <div className="glass-strong rounded-[28px] p-6 sm:p-8 animate-fade-up-delay-1">
          <p className="mono-label mb-3">Onboarding</p>
          <h1 className="text-3xl font-semibold tracking-tight text-[var(--foreground)]">
            Bare Minimum Setup
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
            Get remote access ready in a few minutes. No complicated networking
            required.
          </p>

          <section className="mt-8">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              You only need
            </h2>
            <ul className="mt-3 space-y-2.5">
              <li className="flex gap-3 rounded-2xl glass p-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/80 text-[var(--accent)]">
                  <Laptop className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-[var(--foreground)]">A computer</p>
                  <p className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-[var(--muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Monitor className="h-3 w-3" /> Windows
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Laptop className="h-3 w-3" /> macOS
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Server className="h-3 w-3" /> Linux
                    </span>
                  </p>
                </div>
              </li>
              <li className="flex gap-3 rounded-2xl glass p-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/80 text-[var(--accent)]">
                  <Wifi className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-[var(--foreground)]">Internet connection</p>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    Stable, 5+ Mbps recommended
                  </p>
                </div>
              </li>
              <li className="flex gap-3 rounded-2xl glass p-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/80 text-[var(--accent)]">
                  <UserRound className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-[var(--foreground)]">Remote Elite account</p>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    Free signup — takes under a minute
                  </p>
                </div>
              </li>
            </ul>
          </section>

          <section className="mt-8">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              Setup in 3 steps
            </h2>
            <ol className="mt-3 space-y-3">
              {[
                { n: "1", title: "Sign up", desc: "Create your Remote Elite account." },
                { n: "2", title: "Install", desc: "Download and run the app on each computer." },
                { n: "3", title: "Connect", desc: "Log in to make the device ready for access." },
              ].map((step) => (
                <li key={step.n} className="flex gap-3.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-semibold text-white">
                    {step.n}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-[var(--foreground)]">{step.title}</p>
                    <p className="text-xs text-[var(--muted)]">{step.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <div className="mt-8 flex items-center gap-2 rounded-2xl border border-[var(--success)]/25 bg-[var(--success)]/10 px-3.5 py-3 text-sm text-[var(--success)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            That&apos;s it — you&apos;re ready to go remote.
          </div>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <Link href="/signup" className="flex-1">
              <Button className="w-full" size="lg">
                Sign up
              </Button>
            </Link>
            <Link href="/login" className="flex-1">
              <Button className="w-full" size="lg" variant="secondary">
                Log in
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
