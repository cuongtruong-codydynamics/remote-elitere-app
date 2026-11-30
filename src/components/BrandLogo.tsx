import Image from "next/image";

type BrandLogoProps = {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  tagline?: string;
  inverted?: boolean;
  className?: string;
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
  className = "",
}: BrandLogoProps) {
  const s = sizes[size];

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div
        className={`relative ${s.box} shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-black shadow-[0_0_0_1px_rgba(0,0,0,0.2)]`}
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
        <div className="min-w-0 text-left">
          <p
            className={`${s.name} font-semibold tracking-tight ${
              inverted ? "text-white" : "text-[var(--foreground)]"
            }`}
          >
            Remote
            <span
              className={
                inverted ? "text-[var(--accent-bright)]" : "text-[var(--accent)]"
              }
            >
              Elite
            </span>
          </p>
          {tagline ? (
            <p
              className={`${s.tag} font-medium tracking-wide ${
                inverted
                  ? "text-[var(--accent-bright)]"
                  : "text-[var(--muted)]"
              }`}
            >
              {tagline}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
