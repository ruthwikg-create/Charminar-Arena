import Link from "next/link";
import { Calendar, Clock } from "lucide-react";
import { getGames, getMatches, getTournaments } from "@/lib/data";
import { checkPageFeature } from "@/lib/feature-guard";
import { formatIST } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/arch-frame";
import { PageBanner } from "@/components/ui/page-banner";
import { BracketViewer } from "@/components/brackets/bracket-viewer";

export const metadata = { title: "Brackets" };
export const dynamic = "force-dynamic";

const GAME_LOGO_BY_SLUG: Record<string, string> = {
  bgmi: "/logos/bgmi.png",
  "cod-mobile": "/logos/cod-mobile.svg",
  "free-fire-max": "/logos/free-fire-max.svg",
  "farlight-84": "/logos/farlight-84.svg",
};

export default async function BracketsPage({
  searchParams,
}: {
  searchParams: Promise<{ tournament?: string; game?: string }>;
}) {
  const sp = await searchParams;
  await checkPageFeature("brackets");
  const [gamesRes, tournamentsRes] = await Promise.all([getGames(), getTournaments()]);

  const filtered = sp.game
    ? tournamentsRes.data.filter((t) => t.game?.slug === sp.game)
    : tournamentsRes.data;

  const list =
    filtered.length > 0
      ? filtered
      : tournamentsRes.data;

  const selected =
    list.find((t) => t.id === sp.tournament) ??
    list.find((t) => t.format === "single_elimination" || t.format === "hybrid") ??
    list[0];

  const matchesRes = await getMatches(selected?.id);

  return (
    <div className="w-full">
      <PageBanner
        eyebrow="Head-to-Head Elimination"
        title="Tournament Brackets"
        description="Select a game and exact tournament below — every card displays the exact start time in IST so same-day events never get mixed up."
      />
      <div className="arena-container space-y-8 py-10">

      {/* Game filter strip */}
      <div className="flex flex-wrap items-center gap-2 border-b brass-hairline pb-4">
        <Link
          href="/brackets"
          className={`border px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.16em] ${
            !sp.game
              ? "border-brass bg-brass text-night"
              : "border-line text-ivory-muted hover:border-brass"
          }`}
        >
          All Games
        </Link>
        {gamesRes.data.map((g) => (
          <Link
            key={g.id}
            href={`/brackets?game=${g.slug}`}
            className={`inline-flex items-center gap-2 border px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.16em] ${
              sp.game === g.slug
                ? "border-brass bg-[#f0a02c]/35 text-ivory"
                : "border-line text-ivory-muted hover:border-brass"
            }`}
          >
            <span>{g.short_name}</span>
          </Link>
        ))}
      </div>

      {/* Rich tournament selector cards (disambiguates same-day tournaments by game, mode, status & exact IST time!) */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {list.map((t) => {
          const isSelected = selected?.id === t.id;
          const accent = t.game?.accent_color ?? "#C59B45";
          const logo = GAME_LOGO_BY_SLUG[t.game?.slug ?? ""];
          const href = sp.game
            ? `/brackets?game=${sp.game}&tournament=${t.id}`
            : `/brackets?tournament=${t.id}`;
          return (
            <Link
              key={t.id}
              href={href}
              className={`border p-4 space-y-2.5 transition-colors ${
                isSelected
                  ? "border-brass bg-[#f0a02c]/35"
                  : "border-line bg-night-elevated hover:border-fg/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {logo ? (
                    <img
                      src={logo}
                      alt={t.game?.short_name ?? "Game"}
                      className="h-5 max-w-[68px] object-contain"
                    />
                  ) : (
                    <span
                      className="text-[10px] font-bold uppercase tracking-widest"
                      style={{ color: accent }}
                    >
                      {t.game?.short_name}
                    </span>
                  )}
                </div>
                <StatusBadge status={t.status} />
              </div>

              <div className="font-display font-extrabold text-lg leading-tight text-ivory line-clamp-2">
                {t.title}
              </div>

              <div className="space-y-1 text-[11px] text-ivory-muted">
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3 w-3 text-brass shrink-0" />
                  <span>
                    {formatIST(t.starts_at, {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: undefined,
                      minute: undefined,
                    }).replace(" IST", "")}{" "}
                    · {t.mode.toUpperCase()}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="h-3 w-3 text-teal shrink-0" />
                  <span>
                    {formatIST(t.starts_at, {
                      day: undefined,
                      month: undefined,
                      year: undefined,
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: true,
                    })}
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {selected ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-brass">
                Showing Bracket For
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-black text-ivory">
                {selected.title}
              </h2>
            </div>
            <Link
              href={`/tournaments/${selected.slug}`}
              className="text-[11px] font-bold uppercase tracking-[0.18em] text-teal-bright hover:underline"
            >
              Tournament Details →
            </Link>
          </div>
          <BracketViewer matches={matchesRes.data} />
        </div>
      ) : null}
      </div>
    </div>
  );
}
