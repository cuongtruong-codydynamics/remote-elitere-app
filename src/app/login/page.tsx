"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, Loader2, ShieldCheck, Stethoscope, UserCog, Users } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import { DEMO_USERS } from "@/lib/mock-data";
import { ROLE_LABEL } from "@/lib/navigation";
import { useStore } from "@/lib/store";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";

const ROLES: { role: Role; icon: typeof Users; blurb: string }[] = [
  { role: "administrator", icon: UserCog, blurb: "All facilities, users and configuration" },
  { role: "supervisor", icon: Users, blurb: "Assigned facilities, approvals" },
  { role: "technologist", icon: Stethoscope, blurb: "Attendance, scanners, sessions" },
  { role: "facility_user", icon: Building2, blurb: "One facility, read-only monitoring" },
];

export default function LoginPage() {
  const { signIn, user, hydrated } = useStore();
  const router = useRouter();
  const [role, setRole] = useState<Role>("administrator");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (hydrated && user) router.replace("/dashboard");
  }, [hydrated, user, router]);

  const submit = () => {
    setPending(true);
    // Simulates the Entra redirect + MFA round-trip.
    setTimeout(() => {
      signIn(role);
      router.replace("/dashboard");
    }, 600);
  };

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-md animate-in fade-in-0 slide-in-from-bottom-2 duration-500">
        <div className="mb-7 flex justify-center">
          <BrandLogo size="lg" tagline="RemoteScan Operations" />
        </div>

        <div className="glass-strong rounded-[2rem] p-6 sm:p-8">
          <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Use your organization account. Multifactor authentication is required.
          </p>

          <fieldset className="mt-6">
            <legend className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Demo — sign in as
            </legend>
            <div className="grid gap-2" role="radiogroup">
              {ROLES.map(({ role: r, icon: Icon, blurb }) => {
                const selected = r === role;
                return (
                  <button
                    key={r}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setRole(r)}
                    className={cn(
                      "flex items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      selected
                        ? "border-brand-secondary/50 bg-accent shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]"
                        : "border-border bg-background/30 hover:bg-muted"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-xl",
                        selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{ROLE_LABEL[r]}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {DEMO_USERS[r].name} · {blurb}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "size-4 shrink-0 rounded-full border-2",
                        selected ? "border-primary bg-primary shadow-[inset_0_0_0_3px_var(--background)]" : "border-input"
                      )}
                    />
                  </button>
                );
              })}
            </div>
          </fieldset>

          <Button size="lg" className="mt-6 h-11 w-full rounded-xl text-sm" onClick={submit} disabled={pending || !hydrated}>
            {pending ? <Loader2 className="animate-spin" /> : null}
            Continue with organization account
            {!pending ? <ArrowRight /> : null}
          </Button>

          <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-status-success" />
            Signing in does not clock you in. Development build — synthetic data only, no patient information.
          </p>
        </div>
      </div>
    </div>
  );
}
