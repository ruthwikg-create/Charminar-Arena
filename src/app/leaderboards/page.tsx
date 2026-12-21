import Link from "next/link";
import { getGames, getLeaderboardData, getTournaments } from "@/lib/data";
import { SectionHeading } from "@/components/ui/arch-frame";
import { SampleBanner } from "@/components/ui/sample-banner";
import { LeaderboardClient } from "@/components/leaderboards/leaderboard-client";

export const metadata = { title: "Leaderboards" };
export const dynamic = "force-dynamic";

export default async function LeaderboardsPage({
  searchParams,
}: {
  searchParams: Promise<{ tournament?: string; game?: string }>;
}) {
  const sp = await searchParams;
  const [gamesRes, tournamentsRes, lbRes] = await Promise.all([
    getGames(),
    getTournaments(),
    getLeaderboardData({
      tournamentId: sp.tournament,
      gameSlug: sp.game,
    }),
  ]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6">
      <SectionHeading
        eyebrow="Standings & Podium"
        title="Leaderboards"
        description="Per-tournament and per-game rankings calculated automatically from match scores."
      />
      <SampleBanner show={lbRes.meta.isSampleMode} />

      <div className="flex flex-wrap gap-2">
        <Link
          href="/leaderboards"
          className={`border px-3 py-1.5 text-xs uppercase tracking-wider ${
            !sp.game && !sp.tournament
              ? "border-brass bg-brass/20 text-ivory"
              : "border-brass/30 text-ivory-muted hover:border-brass"
          }`}
        >
          Overall
        </Link>
        {gamesRes.data.map((g) => (
          <Link
            key={g.id}
            href={`/leaderboards?game=${g.slug}`}
            className={`border px-3 py-1.5 text-xs uppercase tracking-wider ${
              sp.game === g.slug
                ? "border-brass bg-brass/20 text-ivory"
                : "border-brass/30 text-ivory-muted hover:border-brass"
            }`}
          >
            {g.short_name}
          </Link>
        ))}
        {tournamentsRes.data.map((t) => (
          <Link
            key={t.id}
            href={`/leaderboards?tournament=${t.id}`}
            className={`border px-3 py-1.5 text-xs ${
              sp.tournament === t.id
                ? "border-teal bg-teal/20 text-ivory"
                : "border-white/15 text-ivory-muted hover:border-teal/60"
            }`}
          >
            {t.title}
          </Link>
        ))}
      </div>

      <LeaderboardClient rows={lbRes.rows} initialTieBreak={lbRes.tieBreakOrder} />
    </div>
  );
}
