import { EyeOff, Lock, MonitorOff, Unplug } from "lucide-react";
import { formatTime } from "@/lib/time-zone";
import type { ConnectionStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export type PreviewAccess = "granted" | "restricted" | "unsupported";

/**
 * Stand-in for an authorized vendor screen preview (§8). Deliberately
 * abstract so it can't be mistaken for a real scanner console. Real previews
 * come only from approved vendor APIs and are never stored.
 */
export function SimulatedPreview({
  label,
  connection,
  access,
  now,
  timeZone,
  restrictedReason,
  className,
}: {
  label: string;
  connection: ConnectionStatus;
  access: PreviewAccess;
  now: number;
  timeZone: string;
  restrictedReason?: string;
  className?: string;
}) {
  const base = "relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl";
  if (access === "unsupported") {
    return (
      <div className={cn(base, "border border-dashed border-border bg-muted/60 text-muted-foreground", className)}>
        <Center icon={MonitorOff} text="Preview not supported by this vendor" />
      </div>
    );
  }
  if (access === "restricted") {
    return (
      <div className={cn(base, "border border-dashed border-border bg-muted/60 text-muted-foreground", className)}>
        <Center icon={Lock} text={restrictedReason ?? "Preview restricted"} />
      </div>
    );
  }
  const down = connection === "disconnected" || connection === "unknown";
  return (
    <div
      className={cn(base, "bg-[#071b24] text-[#89d6fb]", className)}
      role="img"
      aria-label={`Simulated preview for ${label}${down ? ", signal lost" : ""}`}
    >
      {/* Abstract grid — intentionally not a UI likeness. */}
      <div
        aria-hidden
        className="absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            "linear-gradient(rgba(137,214,251,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(137,214,251,0.12) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{ background: "radial-gradient(60% 60% at 50% 40%, rgba(2,169,247,0.22), transparent 70%)" }}
      />
      {down ? (
        <Center icon={connection === "unknown" ? EyeOff : Unplug} text={connection === "unknown" ? "No signal" : "Signal lost"} tone="text-[#f87171]" />
      ) : (
        <div className="relative flex flex-col items-center gap-1 text-center">
          <span className="font-mono text-[10px] tracking-[0.2em] uppercase opacity-70">Simulated vendor preview</span>
          <span className="font-mono text-sm font-semibold">{label}</span>
        </div>
      )}
      <span className="absolute top-2 left-2 flex items-center gap-1.5 rounded-md bg-black/40 px-1.5 py-0.5 font-mono text-[10px]">
        <span className={cn("size-1.5 rounded-full", down ? "bg-[#f87171]" : connection === "degraded" ? "bg-[#fbbf24]" : "bg-[#4ade80] live-pulse")} />
        {down ? "OFFLINE" : connection === "degraded" ? "DEGRADED" : "LIVE"}
      </span>
      <span className="tabular absolute right-2 bottom-2 rounded-md bg-black/40 px-1.5 py-0.5 font-mono text-[10px]">
        {formatTime(now, timeZone)}
      </span>
      <span className="absolute bottom-2 left-2 rounded-md bg-black/40 px-1.5 py-0.5 font-mono text-[10px] opacity-80">VIEW ONLY</span>
    </div>
  );
}

function Center({ icon: Icon, text, tone }: { icon: typeof Lock; text: string; tone?: string }) {
  return (
    <div className={cn("relative flex flex-col items-center gap-1.5 px-4 text-center text-xs", tone)}>
      <Icon className="size-5" />
      {text}
    </div>
  );
}

/** Who may see a preview: managers in scope, or the technologist running it. */
export function previewAccess(opts: {
  supportsPreview: boolean;
  role: string;
  isAssignedTechInSession: boolean;
}): { access: PreviewAccess; reason?: string } {
  if (!opts.supportsPreview) return { access: "unsupported" };
  if (opts.role === "administrator" || opts.role === "supervisor") return { access: "granted" };
  if (opts.isAssignedTechInSession) return { access: "granted" };
  return { access: "restricted", reason: "Available to the assigned technologist during a session" };
}
