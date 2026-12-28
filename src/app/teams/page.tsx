import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getGames, getLeaderboardData, getTeamIdsForPlayer, getTeams } from "@/lib/data";
import { checkPageFeature } from "@/lib/feature-guard";
import { getSessionActor } from "@/lib/auth";
import { PageBanner } from "@/components/ui/page-banner";
import { resolveArenaArt } from "@/components/ui/arena-art";

export const metadata = { title: "Teams" };
export const dynamic = "force-dynamic";

export default async function TeamsPage() {
  await checkPageFeature("teams");
  const [teamsRes, gamesRes, lbRes, actor] = await Promise.all([
    getTeams(),
    getGames(),
    getLeaderboardData(),
    getSessionActor(),
  ]);
  const viewerTeamIds = actor?.playerId ? await getTeamIdsForPlayer(actor.playerId) : [];
  const viewerTeams = new Set(viewerTeamIds);

  const statsMap = new Map(lbRes.rows.map((r) => [r.team_id, r]));

  return (
    <div className="w-full">
      <PageBanner
        eyebrow="Official Organizations & Squads"
        title="Teams"
        description="Registered Hyderabad esports rosters, rankings, kills, and match history. Private contact info is never shown publicly."
      />
      <div className="arena-container space-y-10 py-10">

      {teamsRes.data.length === 0 ? (
        <div className="border brass-hairline bg-night-elevated p-14 text-center text-ivory-muted">
          No teams registered yet.
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {teamsRes.data.map((t) => {
            const game = gamesRes.data.find((g) => g.id === t.primary_game_id);
            const bg = resolveArenaArt(game?.slug, game?.icon_url);
            const stat = statsMap.get(t.id);

            return (
              <Link
                key={t.id}
                href={`/teams/${t.slug}`}
                className="group relative overflow-hidden border brass-hairline bg-night-elevated transition-colors hover:border-brass flex flex-col"
              >
                <div className="relative p-6 sm:p-8 flex items-start justify-between gap-4 border-b border-fg bg-surface-stage text-white overflow-hidden">
                  <img
                    src={bg}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 group-hover:opacity-45 group-hover:scale-105 transition-all duration-300"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/95 via-black/80 to-black/50" />

                  <div className="relative z-10 flex items-center gap-4">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center border-2 border-fg-on-stage bg-surface-stage font-display text-xl text-fg-on-stage overflow-hidden p-1">
                      {t.logo_url ? (
                        <img src={t.logo_url} alt={t.name} className="h-full w-full object-contain" />
                      ) : (
                        t.tag
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em]">
                        <span className="text-brand">{game?.short_name ?? "ESPORTS"}</span>
                        <span className="text-white/70">· {t.region}</span>
                      </div>
                      <h2 className="font-display text-3xl leading-none text-white group-hover:text-brand transition-colors mt-1">
                        {t.name}
                        {viewerTeams.has(t.id) ? (
                          <span className="ml-2 align-middle bg-brand px-1.5 py-0.5 font-sans text-[10px] font-bold uppercase tracking-[0.14em] text-brand-ink">
                            You
                          </span>
                        ) : null}
                      </h2>
                    </div>
                  </div>

                  {stat ? (
                    <div className="relative z-10 text-right shrink-0">
                      <div className="text-[9px] uppercase tracking-[0.2em] text-white/70">
                        Rank
                      </div>
                      <div className="font-display text-3xl text-brand leading-none">
                        #{stat.rank}
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                  <p className="text-sm text-ivory-muted leading-relaxed">
                    {t.bio || "Competitive Hyderabad roster competing on Charminar Arena."}
                  </p>
                  <div className="grid grid-cols-3 border brass-hairline divide-x divide-line bg-night text-center">
                    <div className="py-3">
                      <div className="font-display font-black text-xl text-ivory tabular-nums">
                        {stat?.total_points ?? 0}
                      </div>
                      <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-ivory-muted">
                        Points
                      </div>
                    </div>
                    <div className="py-3">
                      <div className="font-display font-black text-xl text-teal-bright tabular-nums">
                        {stat?.kills ?? 0}
                      </div>
                      <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-ivory-muted">
                        Kills
                      </div>
                    </div>
                    <div className="py-3">
                      <div className="font-display font-black text-xl text-brass tabular-nums">
                        {stat?.wins ?? 0}
                      </div>
                      <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-ivory-muted">
                        Wins
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-end text-[10px] font-bold uppercase tracking-[0.2em] text-brass">
                    View Roster & Match History <ArrowUpRight className="h-3.5 w-3.5 ml-1" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
}
