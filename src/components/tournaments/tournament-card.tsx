import Link from "next/link";
import { Calendar, MapPin, Trophy, Users } from "lucide-react";
import type { Tournament } from "@/lib/types";
import { formatIST } from "@/lib/utils";
import { TiltCard } from "@/components/ui/tilt-card";
import { StatusBadge } from "@/components/ui/arch-frame";
import { Button } from "@/components/ui/button";

export function TournamentCard({ tournament }: { tournament: Tournament }) {
  const accent = tournament.game?.accent_color ?? "#C59B45";
  const slotsLeft = tournament.slots_left ?? tournament.max_slots;
  const fillPct = Math.min(
    100,
    Math.round((((tournament.used_slots ?? 0) / Math.max(1, tournament.max_slots)) * 100)),
  );

  return (
    <TiltCard className="flex flex-col overflow-hidden h-full">
      <div className="relative h-40 w-full overflow-hidden border-b brass-hairline bg-night">
        <img
          src={tournament.banner_url || "/gallery/arch-night.svg"}
          alt={tournament.title}
          className="h-full w-full object-cover opacity-80 transition-transform duration-300 hover:scale-105"
        />
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(180deg, rgba(13,11,20,0.12) 0%, rgba(13,11,20,0.92) 100%)`,
          }}
        />
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
          <span
            className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-night"
            style={{ backgroundColor: accent }}
          >
            {tournament.game?.short_name ?? "GAME"}
          </span>
          <span className="border border-ivory/30 bg-night/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-ivory">
            {tournament.mode}
          </span>
        </div>
        <div className="absolute top-3 right-3">
          <StatusBadge status={tournament.status} />
        </div>
        <div className="absolute bottom-3 left-4 right-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brass">
            {tournament.entry_fee > 0 ? `₹${tournament.entry_fee} Entry` : "Free Entry · ₹0"}
          </div>
          <h3 className="font-display text-lg leading-tight text-ivory line-clamp-2">
            {tournament.title}
          </h3>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div className="space-y-2.5 text-xs sm:text-sm text-ivory-muted">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-brass shrink-0" />
            <span>{formatIST(tournament.starts_at)}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-teal shrink-0" />
            <span className="line-clamp-1">
              {tournament.venue_type.toUpperCase()} · {tournament.venue_area}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-brass shrink-0" />
            <span className="text-ivory font-semibold">{tournament.prize_pool_text}</span>
          </div>

          <div className="pt-1 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-ivory-muted">
                <Users className="h-3.5 w-3.5 text-brass" />
                Slots Remaining
              </span>
              <span className="font-semibold text-ivory">
                {slotsLeft} / {tournament.max_slots}
              </span>
            </div>
            <div className="h-1.5 w-full bg-white/10 overflow-hidden">
              <div
                className="h-full transition-all"
                style={{ width: `${fillPct}%`, backgroundColor: accent }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-2">
          <Button asChild variant="outline" size="sm" className="flex-1">
            <Link href={`/tournaments/${tournament.slug}`}>View Details</Link>
          </Button>
          {tournament.status === "registration_open" && slotsLeft > 0 ? (
            <Button asChild variant="primary" size="sm" className="flex-1">
              <Link href={`/register/${tournament.slug}`}>Register</Link>
            </Button>
          ) : null}
        </div>
      </div>
    </TiltCard>
  );
}
