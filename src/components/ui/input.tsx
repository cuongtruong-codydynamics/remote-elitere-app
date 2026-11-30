import type { InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function Input({ label, error, className = "", id, ...props }: InputProps) {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, "-");
  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={inputId} className="text-sm font-medium text-[var(--muted)]">
          {label}
        </label>
      ) : null}
      <input
        id={inputId}
        className={`h-11 w-full rounded-xl border border-white/80 bg-white/55 px-3.5 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-2)] outline-none backdrop-blur-md transition-all duration-200 focus:border-[var(--accent)] focus:bg-white/75 focus:ring-2 focus:ring-[var(--accent)]/20 ${error ? "border-[var(--danger)]" : ""} ${className}`}
        {...props}
      />
      {error ? <p className="text-xs text-[var(--danger)]">{error}</p> : null}
    </div>
  );
}
