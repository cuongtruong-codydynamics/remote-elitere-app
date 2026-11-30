import { cn } from "@/lib/utils";
import type { StatusTone } from "@/lib/status";

const TONE_TEXT: Record<StatusTone, string> = {
  success: "text-status-success",
  danger: "text-status-danger",
  warning: "text-status-warning",
  info: "text-status-info",
  neutral: "text-status-neutral",
};

const TONE_BG: Record<StatusTone, string> = {
  success: "bg-status-success",
  danger: "bg-status-danger",
  warning: "bg-status-warning",
  info: "bg-status-info",
  neutral: "bg-status-neutral",
};

export function StatusDot({
  tone,
  live,
  className,
}: {
  tone: StatusTone;
  live?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-2 shrink-0 rounded-full", TONE_BG[tone], live && "live-pulse", className)}
    />
  );
}

/** Dot + label so status never relies on color alone. */
export function StatusBadge({
  meta,
  className,
}: {
  meta: { label: string; tone: StatusTone; live?: boolean };
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-current/15 bg-current/8 px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        TONE_TEXT[meta.tone],
        className
      )}
    >
      <StatusDot tone={meta.tone} live={meta.live} />
      {meta.label}
    </span>
  );
}

export function toneText(tone: StatusTone) {
  return TONE_TEXT[tone];
}
