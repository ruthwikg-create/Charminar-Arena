"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Route error boundary:", error.digest ?? "client-error");
  }, [error]);

  return (
    <section className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-lac mb-2">
        Arena Error
      </div>
      <h1 className="font-display text-3xl text-ivory mb-3">Something went wrong</h1>
      <p className="text-sm text-ivory-muted mb-6">
        We hit an unexpected issue while loading this view. Please try again.
      </p>
      <Button variant="brass" onClick={reset}>
        Try Again
      </Button>
    </section>
  );
}
