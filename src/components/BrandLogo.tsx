import Image from "next/image";
import { cn } from "@/lib/utils";

type BrandLogoProps = {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  tagline?: string;
  inverted?: boolean;
  className?: string;
  /** Extra classes for the wordmark block (e.g. hide when rail collapses). */
  wordmarkClassName?: string;
};

const sizes = {
  sm: { box: "h-8 w-8", img: 32, name: "text-sm", tag: "text-[10px]" },
  md: { box: "h-9 w-9", img: 36, name: "text-sm", tag: "text-[10px]" },
  lg: { box: "h-12 w-12", img: 48, name: "text-base", tag: "text-xs" },
} as const;

export function BrandLogo({
  size = "md",
  showWordmark = true,
  tagline,
  inverted = false,
  className,
  wordmarkClassName,
}: BrandLogoProps) {
  const s = sizes[size];

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div
        className={cn(
          s.box,
          "relative shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-black shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_4px_12px_rgba(1,48,63,0.3)]"
        )}
      >
        <Image
          src="/logo-mark.png"
          alt="Remote Elite"
          width={s.img}
          height={s.img}
          className="h-full w-full object-cover"
          priority
        />
      </div>
      {showWordmark ? (
        <div className={cn("min-w-0 text-left", wordmarkClassName)}>
          <p
            className={cn(
              s.name,
              "font-semibold tracking-tight whitespace-nowrap",
              inverted ? "text-white" : "text-foreground"
            )}
          >
            Remote
            <span className={inverted ? "text-brand-light" : "text-brand-secondary"}>Elite</span>
          </p>
          {tagline ? (
            <p
              className={cn(
                s.tag,
                "font-medium tracking-wide whitespace-nowrap",
                inverted ? "text-brand-light/80" : "text-muted-foreground"
              )}
            >
              {tagline}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
