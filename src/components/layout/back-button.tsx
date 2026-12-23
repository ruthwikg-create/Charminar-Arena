"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

/**
 * A prominent, consistent "go back" button used across detail pages.
 * Prefers real browser history (so it returns the user exactly where they came
 * from) and falls back to a deterministic section index when there is no
 * in-app history to return to (e.g. a direct link / fresh tab).
 */
export function BackButton({
  fallbackHref = "/",
  label = "Back",
  className = "",
}: {
  fallbackHref?: string;
  label?: string;
  className?: string;
}) {
  const router = useRouter();

  const handleClick = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`inline-flex w-fit items-center gap-2 border border-line bg-night-elevated px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.2em] text-brass transition-colors hover:border-brass hover:text-ivory cursor-pointer ${className}`}
    >
      <ArrowLeft className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}
