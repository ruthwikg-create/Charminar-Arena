import Link from "next/link";
import { ArrowUpRight, MapPin, Users } from "lucide-react";
import type { Tournament } from "@/lib/types";
import { formatIST } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/arch-frame";
import { resolveArenaArt } from "@/components/ui/arena-art";

export function TournamentCard({ tournament }: { tournament: Tournament }) {
  const slotsLeft = tournament.slots_left ?? tournament.max_slots;
  const fillPct = Math.min(
    100,
    Math.round(((tournament.used_slots ?? 0) / Math.max(1, tournament.max_slots)) * 100),
  );
  const bg = resolveArenaArt(
    tournament.game?.slug,
    tournament.banner_url,
    tournament.game?.icon_url,
  );

  return (
    <div className="group relative flex flex-col justify-between overflow-hidden rounded-[4px] border border-line bg-surface-card transition-all hover:border-crimson hover:shadow-lg h-full">
      <div className="relative h-44 w-full overflow-hidden border-b-2 border-b-crimson bg-surface-ad">
        <img
          src={bg}
          alt={tournament.title}
          className="h-full w-full object-cover object-top opacity-65 transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#06070a] via-[#06070a]/65 to-[#06070a]/20" />
        <div className="absolute top-3 left-4 right-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-[2px] bg-brand px-2 py-0.5 text-[10px] font-condensed font-extrabold uppercase tracking-[0.12em] text-brand-ink">
              {tournament.game?.short_name ?? "GAME"}
            </span>
            <span className="rounded-[2px] border border-white/25 bg-surface-stage/85 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white">
              {tournament.mode}
            </span>
          </div>
          <StatusBadge status={tournament.status} />
        </div>
        <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-condensed font-bold uppercase tracking-[0.16em] text-brand">
              {tournament.entry_fee > 0 ? `₹${tournament.entry_fee} Entry` : "Free Entry · ₹0"}
            </div>
            <h3 className="font-condensed font-extrabold text-2xl leading-[0.98] uppercase text-white line-clamp-2">
              {tournament.title}
            </h3>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div className="space-y-3">
          <div className="flex items-end justify-between gap-2 border-b border-line pb-3">
            <div className="text-[11px] uppercase tracking-[0.1em] text-fg-muted">
              {formatIST(tournament.starts_at)}
            </div>
            <div className="text-right shrink-0">
              <div className="text-[9px] uppercase tracking-[0.16em] text-fg-muted">Prize</div>
              <div className="font-condensed font-extrabold text-2xl leading-none text-brand-strong">
                {tournament.prize_pool_text.replace(" (Sample)", "")}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-fg-secondary">
            <MapPin className="h-3.5 w-3.5 text-crimson-text shrink-0" />
            <span className="truncate">
              {tournament.venue_type.toUpperCase()} · {tournament.venue_area}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1.5 uppercase tracking-wider text-fg-muted">
                <Users className="h-3 w-3 text-crimson-text" /> Slots Left
              </span>
              <span className="font-bold text-fg tabular-nums">
                {slotsLeft} / {tournament.max_slots}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-[1px] bg-surface-sunken overflow-hidden">
              <div
                className="h-full bg-crimson"
                style={{ width: `${fillPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <Link
            href={`/tournaments/${tournament.slug}`}
            className="flex-1 rounded-[3px] border border-line-strong bg-surface py-2.5 text-center text-xs font-condensed font-bold uppercase tracking-[0.12em] text-fg hover:border-crimson hover:text-crimson-text transition-colors"
          >
            Details
          </Link>
          {tournament.status === "registration_open" && slotsLeft > 0 ? (
            <Link
              href={`/register/${tournament.slug}`}
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-[3px] bg-crimson py-2.5 text-xs font-condensed font-bold uppercase tracking-[0.12em] text-crimson-ink hover:bg-crimson-hover transition-colors"
            >
              Register <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
