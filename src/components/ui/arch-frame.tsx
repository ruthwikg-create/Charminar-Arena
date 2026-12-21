import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function ArchFrame({
  children,
  className,
  accent = "brass",
}: {
  children: ReactNode;
  className?: string;
  accent?: "brass" | "lac" | "teal" | "ivory";
}) {
  const borderClass =
    accent === "lac"
      ? "border-lac/55"
      : accent === "teal"
        ? "border-teal/55"
        : accent === "ivory"
          ? "border-ivory/40"
          : "border-brass/45";

  return (
    <div
      className={cn(
        "relative charminar-arch border bg-night-elevated/90 p-5 sm:p-6 transition-colors",
        borderClass,
        className,
      )}
    >
      <div className="pointer-events-none absolute top-2 left-1/2 h-1.5 w-10 -translate-x-1/2 bg-brass/50" />
      {children}
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  className,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-4 md:flex-row md:items-end md:justify-between", className)}>
      <div className="space-y-2 max-w-2xl">
        <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.26em] text-brass">
          <span className="inline-block h-[1px] w-7 bg-brass" />
          <span>{eyebrow}</span>
        </div>
        <h2 className="font-display text-2xl sm:text-3xl md:text-4xl text-ivory tracking-tight">
          {title}
        </h2>
        {description ? <p className="text-sm sm:text-base text-ivory-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const normalized = status.toLowerCase();
  const styles =
    normalized === "registration_open" || normalized === "approved" || normalized === "completed"
      ? "border-teal/60 bg-teal/15 text-teal-bright"
      : normalized === "live"
        ? "border-lac/70 bg-lac/20 text-[#ff8796]"
        : normalized === "pending" || normalized === "waitlisted"
          ? "border-brass/70 bg-brass/15 text-[#efd08a]"
          : "border-ivory/25 bg-white/5 text-ivory-muted";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em]",
        styles,
        className,
      )}
    >
      {normalized === "live" ? (
        <span className="h-1.5 w-1.5 rounded-full bg-lac animate-pulse" />
      ) : null}
      {status.replaceAll("_", " ")}
    </span>
  );
}
