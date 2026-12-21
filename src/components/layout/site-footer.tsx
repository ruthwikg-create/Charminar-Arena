import Link from "next/link";
import { publicEnv } from "@/lib/env";

export function SiteFooter() {
  return (
    <footer className="relative z-10 mt-20 border-t brass-hairline bg-night/95">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="space-y-3 md:col-span-2">
            <div className="flex items-center gap-3">
              <img src="/logo.svg" alt="Charminar Arena" width={36} height={36} className="h-9 w-9" />
              <div>
                <div className="font-display text-lg text-ivory">CHARMINAR ARENA</div>
                <div className="text-[11px] uppercase tracking-[0.24em] text-brass">
                  Hyderabad Competitive Esports
                </div>
              </div>
            </div>
            <p className="max-w-md text-sm text-ivory-muted">
              Independent community tournament circuit for BGMI, Call of Duty: Mobile, Free Fire
              MAX, and Farlight 84 players near Hyderabad. Free entry during Season 1. Not
              affiliated with or endorsed by game publishers.
            </p>
            <p className="text-xs text-brass/90">{publicEnv.NEXT_PUBLIC_VENUE_AREA}</p>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brass">
              Arena
            </div>
            <ul className="space-y-2 text-ivory-muted">
              <li>
                <Link href="/tournaments" className="hover:text-ivory">
                  Tournaments
                </Link>
              </li>
              <li>
                <Link href="/leaderboards" className="hover:text-ivory">
                  Leaderboards
                </Link>
              </li>
              <li>
                <Link href="/brackets" className="hover:text-ivory">
                  Brackets
                </Link>
              </li>
              <li>
                <Link href="/schedule" className="hover:text-ivory">
                  Schedule (IST)
                </Link>
              </li>
              <li>
                <Link href="/teams" className="hover:text-ivory">
                  Teams & Players
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brass">
              Desk & Policies
            </div>
            <ul className="space-y-2 text-ivory-muted">
              <li>
                <Link href="/my-matches" className="hover:text-ivory">
                  My Matches
                </Link>
              </li>
              <li>
                <Link href="/gallery" className="hover:text-ivory">
                  Gallery
                </Link>
              </li>
              <li>
                <Link href="/news" className="hover:text-ivory">
                  News
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-ivory">
                  Contact
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-ivory">
                  Privacy & Data Deletion
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t brass-hairline pt-6 text-xs text-ivory-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Charminar Arena. All rights reserved.</p>
          <p>All times displayed in India Standard Time (IST · UTC+5:30).</p>
        </div>
      </div>
    </footer>
  );
}
