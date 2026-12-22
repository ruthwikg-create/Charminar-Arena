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
      ? "border-t-crimson"
      : accent === "teal"
        ? "border-t-success"
        : accent === "ivory"
          ? "border-t-fg"
          : "border-t-brand";

  return (
    <div
      className={cn(
        "relative rounded-[4px] border border-line border-t-[3px] bg-surface-card p-5 sm:p-6 text-fg shadow-[var(--shadow-sm)]",
        borderClass,
        className,
      )}
    >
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
  as = "h2",
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  as?: "h1" | "h2";
}) {
  const Heading = as;
  return (
    <div
      className={cn(
        "flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-line pb-4",
        className,
      )}
    >
      <div className="space-y-1.5 max-w-2xl">
        <div className="eyebrow-ds">
          <span className="inline-block h-[2px] w-5 bg-crimson" />
          <span>{eyebrow}</span>
        </div>
        <Heading className="font-condensed font-extrabold text-2xl sm:text-3xl md:text-4xl text-fg tracking-tight uppercase">
          {title}
        </Heading>
        {description ? <p className="text-sm sm:text-base text-fg-muted">{description}</p> : null}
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
    normalized === "live"
      ? "bg-crimson text-crimson-ink border-crimson"
      : normalized === "registration_open" || normalized === "approved" || normalized === "upcoming"
        ? "bg-brand text-brand-ink border-brand"
        : normalized === "pending" || normalized === "waitlisted"
          ? "bg-warning-bg text-warning border-brand"
          : normalized === "completed"
            ? "bg-success text-on-solid border-success"
            : "bg-surface-sunken text-fg-secondary border-line";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-0.5 text-[10px] font-condensed font-extrabold uppercase tracking-[0.12em]",
        styles,
        className,
      )}
    >
      {normalized === "live" ? (
        <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
      ) : null}
      {status.replaceAll("_", " ")}
    </span>
  );
}
