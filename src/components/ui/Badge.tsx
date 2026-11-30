interface BadgeProps {
  status: "online" | "offline" | "active" | "ended";
}

const styles: Record<BadgeProps["status"], string> = {
  online: "text-[#0f6b48]",
  offline: "text-[#3d5568]",
  active: "text-[#0a6fa3]",
  ended: "text-[#3d5568]",
};

const dots: Record<BadgeProps["status"], string> = {
  online: "bg-[var(--success)]",
  offline: "bg-[var(--muted-2)]",
  active: "bg-[var(--accent)]",
  ended: "bg-[var(--muted-2)]",
};

const labels: Record<BadgeProps["status"], string> = {
  online: "Online",
  offline: "Offline",
  active: "Active",
  ended: "Ended",
};

export function Badge({ status }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium ${styles[status]}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${dots[status]} ${
          status === "online" || status === "active" ? "animate-pulse-dot" : ""
        }`}
      />
      {labels[status]}
    </span>
  );
}
