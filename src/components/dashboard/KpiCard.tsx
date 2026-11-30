import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight } from "lucide-react";
import type { StatusTone } from "@/lib/status";
import { cn } from "@/lib/utils";

const ICON_TONE: Record<StatusTone | "brand", string> = {
  brand: "bg-primary/12 text-primary dark:bg-primary/18",
  success: "bg-status-success/12 text-status-success",
  danger: "bg-status-danger/12 text-status-danger",
  warning: "bg-status-warning/14 text-status-warning",
  info: "bg-status-info/12 text-status-info",
  neutral: "bg-status-neutral/12 text-status-neutral",
};

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "brand",
  href,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  tone?: StatusTone | "brand";
  href?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className={cn("flex size-9 items-center justify-center rounded-xl", ICON_TONE[tone])}>
          <Icon className="size-4.5" strokeWidth={2} />
        </span>
        {href ? (
          <ArrowUpRight className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
        ) : null}
      </div>
      <div className="mt-3">
        <p className="tabular text-[1.7rem] leading-none font-semibold tracking-tight">{value}</p>
        <p className="mt-1.5 text-sm font-medium">{label}</p>
        {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    </>
  );
  const cls = "glass group block rounded-2xl p-4 transition-transform";
  return href ? (
    <Link href={href} className={cn(cls, "hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/50 outline-none")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
