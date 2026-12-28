import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { getGames, getTeamBySlug, getTrophiesForTeam } from "@/lib/data";
import { checkPageFeature } from "@/lib/feature-guard";
import { TrophyCabinet, TrophyCornerStrip } from "@/components/players/trophy-badge";
import { BackButton } from "@/components/layout/back-button";

export const dynamic = "force-dynamic";

export default async function TeamDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  await checkPageFeature("teams");
  const [{ team, members, scores }, gamesRes] = await Promise.all([
    getTeamBySlug(slug),
    getGames(),
  ]);
  if (!team) notFound();

  const trophies = await getTrophiesForTeam(team.id);

  const game = gamesRes.data.find((g) => g.id === team.primary_game_id);
  const accent = game?.accent_color ?? "#C59B45";
  const totalKills = scores.reduce((acc, s) => acc + Number(s.kills), 0);
  const totalPts = scores.reduce((acc, s) => acc + Number(s.total_points), 0);
  const wins = scores.filter((s) => s.placement === 1).length;

  return (
    <div className="mx-auto max-w-[1440px] space-y-10 px-6 py-12 sm:px-10 lg:px-14">
      <BackButton fallbackHref="/teams" label="All Teams" />

      {/* Official Team Organization Banner */}
      <div className="relative">
      <div className="border brass-hairline bg-night-elevated overflow-hidden">
        <div className="p-8 sm:p-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between border-b brass-hairline">
          <div className="flex items-center gap-5">
            <div
              className="flex h-20 w-20 shrink-0 items-center justify-center border-2 bg-night font-display font-black text-2xl overflow-hidden p-1.5"
              style={{ borderColor: accent, color: accent }}
            >
              {team.logo_url ? (
                <img src={team.logo_url} alt={team.name} className="h-full w-full object-contain" />
              ) : (
                team.tag
              )}
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em]">
                <span style={{ color: accent }}>{game?.name ?? "Esports"}</span>
                <span className="text-ivory-muted">· {team.region}</span>
              </div>
              <h1 className="font-display font-black text-4xl sm:text-5xl text-ivory leading-none">
                {team.name} <span className="text-brass">[{team.tag}]</span>
              </h1>
              <p className="text-sm text-ivory-muted pt-1 max-w-xl">{team.bio}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-line bg-night text-center">
          <div className="p-5">
            <div className="font-display font-black text-3xl text-ivory tabular-nums">
              {totalPts}
            </div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-brass mt-1">
              Total Points
            </div>
          </div>
          <div className="p-5">
            <div className="font-display font-black text-3xl text-teal-bright tabular-nums">
              {totalKills}
            </div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-ivory-muted mt-1">
              Total Kills
            </div>
          </div>
          <div className="p-5">
            <div className="font-display font-black text-3xl text-lac-bright tabular-nums">
              {wins}
            </div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-ivory-muted mt-1">
              Lobby Wins
            </div>
          </div>
          <div className="p-5">
            <div className="font-display font-black text-3xl text-ivory tabular-nums">
              {scores.length}
            </div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-ivory-muted mt-1">
              Matches Logged
            </div>
          </div>
        </div>
      </div>
      {trophies.length > 0 ? (
        <div className="absolute right-4 top-4 z-20 rounded-sm bg-night/70 p-2 backdrop-blur-sm">
          <TrophyCornerStrip trophies={trophies} />
        </div>
      ) : null}
      </div>

      {/* Trophies Secured */}
      <TrophyCabinet trophies={trophies} />

      {/* Active Roster with Player Portraits */}
      <section className="space-y-4">
        <h2 className="font-display font-black text-3xl text-ivory border-b brass-hairline pb-3">
          Active Roster ({members.length})
        </h2>
        {members.length === 0 ? (
          <p className="border brass-hairline bg-night-elevated p-6 text-sm text-ivory-muted">
            No roster members listed yet.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {members.map((m) => (
              <Link
                key={m.id}
                href={m.player ? `/players/${m.player.handle}` : "#"}
                className="group border brass-hairline bg-night-elevated overflow-hidden hover:border-brass transition-colors"
              >
                <div className="h-44 bg-night border-b brass-hairline flex items-center justify-center overflow-hidden">
                  {m.player?.avatar_url ? (
                    <img
                      src={m.player.avatar_url}
                      alt={m.in_game_name}
                      className="h-full w-full object-cover object-top group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <span className="font-display text-5xl font-black" style={{ color: accent }}>
                      {m.in_game_name.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="p-4 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-brass">
                    {m.role}
                  </div>
                  <div className="font-display font-extrabold text-xl text-ivory group-hover:text-brass">
                    {m.in_game_name}
                  </div>
                  <div className="flex items-center justify-between text-xs text-ivory-muted pt-1">
                    <span className="font-mono">@{m.player?.handle ?? "player"}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-brass" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Match History */}
      <section className="space-y-4">
        <h2 className="font-display font-black text-3xl text-ivory border-b brass-hairline pb-3">
          Recent Match Results
        </h2>
        {scores.length === 0 ? (
          <p className="text-sm text-ivory-muted border brass-hairline bg-night-elevated p-6">
            No match scores recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto border brass-hairline bg-night-elevated">
            <table className="w-full text-left text-sm">
              <thead className="border-b brass-hairline text-[10px] font-bold uppercase tracking-[0.2em] text-ivory-muted">
                <tr>
                  <th className="px-5 py-3.5">Placement</th>
                  <th className="px-5 py-3.5">Kills</th>
                  <th className="px-5 py-3.5">Placement Pts</th>
                  <th className="px-5 py-3.5 text-right">Total Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {scores.map((s) => (
                  <tr key={s.id}>
                    <td className="px-5 py-4 font-display text-lg font-black text-ivory">
                      #{s.placement}
                    </td>
                    <td className="px-5 py-4 tabular-nums text-ivory-muted">{s.kills}</td>
                    <td className="px-5 py-4 tabular-nums text-ivory-muted">
                      {s.placement_points}
                    </td>
                    <td className="px-5 py-4 text-right font-display font-black text-xl text-brass tabular-nums">
                      {s.total_points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
