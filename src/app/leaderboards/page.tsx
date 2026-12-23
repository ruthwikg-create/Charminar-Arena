import Link from "next/link";
import { getGames, getLeaderboardData, getTeamIdsForPlayer, getTournaments } from "@/lib/data";
import { checkPageFeature } from "@/lib/feature-guard";
import { getSessionActor } from "@/lib/auth";
import { PageBanner } from "@/components/ui/page-banner";
import { LeaderboardClient } from "@/components/leaderboards/leaderboard-client";

export const metadata = { title: "Leaderboards" };
export const dynamic = "force-dynamic";

export default async function LeaderboardsPage({
  searchParams,
}: {
  searchParams: Promise<{ tournament?: string; game?: string }>;
}) {
  const sp = await searchParams;
  await checkPageFeature("leaderboards");
  const [gamesRes, tournamentsRes, lbRes, actor] = await Promise.all([
    getGames(),
    getTournaments(),
    getLeaderboardData({
      tournamentId: sp.tournament,
      gameSlug: sp.game,
    }),
    getSessionActor(),
  ]);
  const viewerTeamIds = actor?.playerId ? await getTeamIdsForPlayer(actor.playerId) : [];

  return (
    <div className="w-full">
      <PageBanner
        eyebrow="Standings & Podium"
        title="Leaderboards"
        description="Per-tournament and per-game rankings calculated automatically from match scores."
      />
      <div className="arena-container space-y-8 py-10">

      <div className="flex flex-wrap gap-2">
        <Link
          href="/leaderboards"
          className={`border px-3 py-1.5 text-xs uppercase tracking-wider ${
            !sp.game && !sp.tournament
              ? "border-brass bg-[#f0a02c]/35 text-ivory"
              : "border-fg/40 text-ivory-muted hover:border-brass"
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
                ? "border-brass bg-[#f0a02c]/35 text-ivory"
                : "border-fg/40 text-ivory-muted hover:border-brass"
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
                ? "border-teal bg-success-bg text-ivory"
                : "border-line text-ivory-muted hover:border-teal/60"
            }`}
          >
            {t.title}
          </Link>
        ))}
      </div>

      <LeaderboardClient
        rows={lbRes.rows}
        initialTieBreak={lbRes.tieBreakOrder}
        viewerTeamIds={viewerTeamIds}
      />
      </div>
    </div>
  );
}
