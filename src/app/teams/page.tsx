import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getGames, getLeaderboardData, getTeams } from "@/lib/data";
import { SectionHeading } from "@/components/ui/arch-frame";
import { SampleBanner } from "@/components/ui/sample-banner";

export const metadata = { title: "Teams" };
export const dynamic = "force-dynamic";

const CARD_ART_BY_GAME: Record<string, string> = {
  bgmi: "/art/card-bgmi.jpg",
  "cod-mobile": "/art/card-codm.jpg",
  "free-fire-max": "/art/card-ffmax.jpg",
  "farlight-84": "/art/card-fl84.jpg",
};

export default async function TeamsPage() {
  const [teamsRes, gamesRes, lbRes] = await Promise.all([
    getTeams(),
    getGames(),
    getLeaderboardData(),
  ]);

  const statsMap = new Map(lbRes.rows.map((r) => [r.team_id, r]));

  return (
    <div className="mx-auto max-w-[1440px] space-y-10 px-6 py-12 sm:px-10 lg:px-14">
      <SectionHeading
        eyebrow="Official Organizations & Squads"
        title="Teams"
        description="Registered Hyderabad esports rosters, rankings, kills, and match history. Private contact info is never shown publicly."
      />
      <SampleBanner show={teamsRes.meta.isSampleMode} />

      {teamsRes.data.length === 0 ? (
        <div className="border brass-hairline bg-night-elevated p-14 text-center text-ivory-muted">
          No teams registered yet.
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {teamsRes.data.map((t) => {
            const game = gamesRes.data.find((g) => g.id === t.primary_game_id);
            const accent = game?.accent_color ?? "#C59B45";
            const bg = CARD_ART_BY_GAME[game?.slug ?? "bgmi"] ?? "/art/card-bgmi.jpg";
            const stat = statsMap.get(t.id);

            return (
              <Link
                key={t.id}
                href={`/teams/${t.slug}`}
                className="group relative overflow-hidden border brass-hairline bg-night-elevated transition-colors hover:border-brass flex flex-col"
              >
                <div className="relative p-6 sm:p-8 flex items-start justify-between gap-4 border-b brass-hairline overflow-hidden">
                  <img
                    src={bg}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 group-hover:opacity-50 group-hover:scale-105 transition-all duration-300"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-night/95 via-night/80 to-night/50" />

                  <div className="relative z-10 flex items-center gap-4">
                    <div
                      className="flex h-16 w-16 shrink-0 items-center justify-center border-2 bg-night font-display font-black text-xl overflow-hidden"
                      style={{ borderColor: accent, color: accent }}
                    >
                      {t.logo_url ? (
                        <img src={t.logo_url} alt={t.name} className="h-full w-full object-cover" />
                      ) : (
                        t.tag
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em]">
                        <span style={{ color: accent }}>{game?.short_name ?? "ESPORTS"}</span>
                        <span className="text-ivory-muted">· {t.region}</span>
                      </div>
                      <h2 className="font-display font-black text-3xl leading-none text-ivory group-hover:text-brass transition-colors mt-1">
                        {t.name}
                      </h2>
                    </div>
                  </div>

                  {stat ? (
                    <div className="relative z-10 text-right shrink-0">
                      <div className="text-[9px] uppercase tracking-[0.2em] text-ivory-muted">
                        Rank
                      </div>
                      <div className="font-display font-black text-3xl text-brass leading-none">
                        #{stat.rank}
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                  <p className="text-sm text-ivory-muted leading-relaxed">
                    {t.bio || "Competitive Hyderabad roster competing on Charminar Arena."}
                  </p>
                  <div className="grid grid-cols-3 border brass-hairline divide-x divide-white/10 bg-night text-center">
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
  );
}
