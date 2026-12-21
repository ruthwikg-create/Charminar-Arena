import Link from "next/link";
import { ArrowUpRight, MapPin, Users } from "lucide-react";
import type { Tournament } from "@/lib/types";
import { formatIST } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/arch-frame";

const CARD_ART_BY_GAME: Record<string, string> = {
  bgmi: "/art/card-bgmi.jpg",
  "cod-mobile": "/art/card-codm.jpg",
  "free-fire-max": "/art/card-ffmax.jpg",
  "farlight-84": "/art/card-fl84.jpg",
};

export function TournamentCard({ tournament }: { tournament: Tournament }) {
  const accent = tournament.game?.accent_color ?? "#C59B45";
  const slotsLeft = tournament.slots_left ?? tournament.max_slots;
  const fillPct = Math.min(
    100,
    Math.round(((tournament.used_slots ?? 0) / Math.max(1, tournament.max_slots)) * 100),
  );
  const bg = CARD_ART_BY_GAME[tournament.game?.slug ?? "bgmi"] ?? "/art/card-bgmi.jpg";

  return (
    <div className="group relative flex flex-col justify-between overflow-hidden border brass-hairline bg-night-elevated transition-colors hover:border-brass/70 h-full">
      <div className="relative h-44 w-full overflow-hidden border-b brass-hairline bg-night">
        <img
          src={bg}
          alt={tournament.title}
          className="h-full w-full object-cover opacity-55 transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-night via-night/65 to-night/20" />
        <div className="absolute top-3 left-4 right-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-night"
              style={{ backgroundColor: accent }}
            >
              {tournament.game?.short_name ?? "GAME"}
            </span>
            <span className="border border-ivory/25 bg-night/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ivory">
              {tournament.mode}
            </span>
          </div>
          <StatusBadge status={tournament.status} />
        </div>
        <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-brass">
              {tournament.entry_fee > 0 ? `₹${tournament.entry_fee} Entry` : "Free Entry · ₹0"}
            </div>
            <h3 className="font-display font-extrabold text-2xl leading-[0.95] text-ivory line-clamp-2">
              {tournament.title}
            </h3>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div className="space-y-3">
          <div className="flex items-end justify-between gap-2 border-b brass-hairline pb-3">
            <div className="text-[11px] uppercase tracking-[0.14em] text-ivory-muted">
              {formatIST(tournament.starts_at)}
            </div>
            <div className="text-right shrink-0">
              <div className="text-[9px] uppercase tracking-[0.18em] text-ivory-muted">Prize</div>
              <div className="font-display font-black text-2xl leading-none text-ivory">
                {tournament.prize_pool_text.replace(" (Sample)", "")}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-ivory-muted">
            <MapPin className="h-3.5 w-3.5 text-teal shrink-0" />
            <span className="truncate">
              {tournament.venue_type.toUpperCase()} · {tournament.venue_area}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1.5 uppercase tracking-wider text-ivory-muted">
                <Users className="h-3 w-3 text-brass" /> Slots Left
              </span>
              <span className="font-bold text-ivory tabular-nums">
                {slotsLeft} / {tournament.max_slots}
              </span>
            </div>
            <div className="h-1 w-full bg-white/10">
              <div className="h-full" style={{ width: `${fillPct}%`, backgroundColor: accent }} />
            </div>
          </div>
        </div>

        <div className="flex items-stretch border-t brass-hairline -mx-5 -mb-5 mt-2">
          <Link
            href={`/tournaments/${tournament.slug}`}
            className="flex-1 py-3.5 text-center text-[11px] font-bold uppercase tracking-[0.18em] text-ivory hover:bg-white/5 transition-colors"
          >
            Details
          </Link>
          {tournament.status === "registration_open" && slotsLeft > 0 ? (
            <Link
              href={`/register/${tournament.slug}`}
              className="flex-1 inline-flex items-center justify-center gap-1.5 bg-lac py-3.5 text-[11px] font-bold uppercase tracking-[0.18em] text-ivory hover:bg-lac-bright transition-colors"
            >
              Register <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
