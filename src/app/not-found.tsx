import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <section className="mx-auto flex min-h-[68vh] max-w-2xl flex-col items-center justify-center px-4 text-center">
      <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-brass mb-3">
        Signal Lost · 404
      </div>
      <h1 className="font-display text-4xl sm:text-5xl text-ivory mb-4">Page Not Found</h1>
      <p className="text-ivory-muted mb-8">
        The route you requested does not exist inside the Charminar Arena courtyard.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button asChild variant="primary">
          <Link href="/">Return Home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/tournaments">Browse Tournaments</Link>
        </Button>
      </div>
    </section>
  );
}
