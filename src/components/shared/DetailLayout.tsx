import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, SearchX } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export function DetailHeader({
  backHref,
  backLabel,
  title,
  subtitle,
  badges,
  actions,
}: {
  backHref: string;
  backLabel: string;
  title: string;
  subtitle?: ReactNode;
  badges?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3">
      <Link
        href={backHref}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" />
        {backLabel}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {badges}
          </div>
          {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

/** Label/value grid for record details. */
export function InfoGrid({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 px-(--card-spacing) sm:grid-cols-2 lg:grid-cols-3">
      {items.map((i) => (
        <div key={i.label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{i.label}</dt>
          <dd className="mt-0.5 text-sm font-medium break-words">{i.value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function NotFoundCard({ entity, backHref }: { entity: string; backHref: string }) {
  return (
    <div className="glass mx-auto mt-16 flex max-w-md flex-col items-center gap-3 rounded-3xl p-8 text-center">
      <SearchX className="size-8 text-muted-foreground" />
      <h1 className="text-lg font-semibold">{entity} not found</h1>
      <p className="text-sm text-muted-foreground">
        It may have been removed, or it belongs to a facility you don&apos;t have access to.
      </p>
      <Link href={backHref} className="text-sm font-medium text-primary hover:underline">
        Back to list
      </Link>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-8 w-72" />
      <Skeleton className="h-9 w-96 rounded-xl" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}
