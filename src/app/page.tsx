import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  getGallery,
  getGames,
  getLeaderboardData,
  getNews,
  getPageContent,
  getTeams,
  getTournaments,
} from "@/lib/data";
import { formatIST } from "@/lib/utils";
import { SampleBanner } from "@/components/ui/sample-banner";
import { HeroShowcase } from "@/components/home/hero-showcase";
import { HeroCountdown } from "@/components/home/hero-countdown";
import { TournamentCard } from "@/components/tournaments/tournament-card";

export const dynamic = "force-dynamic";

const CARD_ART_BY_GAME: Record<string, string> = {
  bgmi: "/art/card-bgmi.jpg",
  "cod-mobile": "/art/card-codm.jpg",
  "free-fire-max": "/art/card-ffmax.jpg",
  "farlight-84": "/art/card-fl84.jpg",
};

const GAME_LOGO_BY_SLUG: Record<string, string> = {
  bgmi: "/logos/bgmi.png",
  "cod-mobile": "/logos/cod-mobile.svg",
  "free-fire-max": "/logos/free-fire-max.svg",
  "farlight-84": "/logos/farlight-84.svg",
};

export default async function HomePage() {
  const [gamesRes, tournamentsRes, leaderboardRes, teamsRes, newsRes, galleryRes, contentRes] =
    await Promise.all([
      getGames(),
      getTournaments(),
      getLeaderboardData(),
      getTeams(),
      getNews(),
      getGallery(),
      getPageContent("home"),
    ]);

  const games = gamesRes.data;
  const openTournaments = tournamentsRes.data.filter(
    (t) => t.status === "registration_open" || t.status === "live",
  );
  const nextTournament =
    tournamentsRes.data.find((t) => t.status === "registration_open") ?? tournamentsRes.data[0];
  const topTeams = leaderboardRes.rows.slice(0, 4);
  const latestNews = newsRes.data.slice(0, 3);
  const galleryPreview = galleryRes.data.slice(0, 4);
  const homeBody = (contentRes.content?.body ?? {}) as {
    tagline?: string;
    how_to_join?: string[];
  };
  const howToJoin = homeBody.how_to_join ?? [
    "Sign in and set your in-game ID.",
    "Choose an open tournament across our four games.",
    "Register your solo, duo, or squad lineup and accept rules.",
    "Track approval and copy private room IDs inside My Matches.",
  ];

  return (
    <div className="w-full">
      {/* FULL-BLEED VATIC-INSPIRED HERO + FLUSH 3-CARD TOURNAMENT STRIP */}
      <HeroShowcase
        tournaments={openTournaments.length > 0 ? openTournaments : tournamentsRes.data}
        registerHref={nextTournament ? `/register/${nextTournament.slug}` : "/tournaments"}
        tagline={
          homeBody.tagline ??
          "Hyderabad's night esports circuit for BGMI, COD:M, Free Fire MAX & Farlight 84 · Free entry"
        }
      />

      {/* COMPACT NEXT DROP COUNTDOWN BAR */}
      {nextTournament ? (
        <section className="border-b brass-hairline bg-night-elevated/90">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-6 py-8 sm:px-10 lg:flex-row lg:items-center lg:justify-between lg:px-14">
            <HeroCountdown
              targetIso={nextTournament.starts_at}
              label={nextTournament.game?.short_name ?? "Next Event"}
            />
            <div className="flex flex-wrap items-center gap-4">
              <div className="text-left lg:text-right">
                <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-brass">
                  Next Lobby Lock
                </div>
                <div className="font-display text-2xl font-extrabold text-ivory">
                  {nextTournament.title}
                </div>
                <div className="text-xs text-ivory-muted">
                  {nextTournament.slots_left ?? nextTournament.max_slots} slots open ·{" "}
                  {formatIST(nextTournament.starts_at)}
                </div>
              </div>
              <Link
                href={`/register/${nextTournament.slug}`}
                className="chamfer-sm inline-flex h-12 items-center gap-2 bg-lac px-7 text-xs font-bold uppercase tracking-[0.18em] text-ivory hover:bg-lac-bright transition-colors"
              >
                Lock Slot <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      <div className="mx-auto max-w-[1440px] px-6 py-14 sm:px-10 lg:px-14 space-y-20">
        <SampleBanner show={tournamentsRes.meta.isSampleMode} />

        {/* FOUR MINARET TITLES (Sharp 4-column hairline grid) */}
        <section className="space-y-6">
          <div className="flex items-end justify-between border-b brass-hairline pb-4">
            <div>
              <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-brass">
                <span className="h-1 w-1 rounded-full bg-lac" />
                <span>Four Minarets</span>
              </div>
              <h2 className="font-display font-black text-4xl sm:text-5xl text-ivory leading-none mt-1">
                Competitive Titles
              </h2>
            </div>
            <Link
              href="/tournaments"
              className="text-[11px] font-bold uppercase tracking-[0.18em] text-ivory/75 hover:text-brass"
            >
              Browse All →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border brass-hairline divide-y sm:divide-y-0 sm:divide-x divide-white/10">
            {games.map((g, idx) => (
              <Link
                key={g.id}
                href={`/tournaments?game=${g.slug}`}
                className="group relative flex min-h-[260px] flex-col justify-between overflow-hidden bg-night-elevated p-6 transition-colors hover:bg-night-panel"
              >
                <img
                  src={CARD_ART_BY_GAME[g.slug] ?? "/art/card-bgmi.jpg"}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 transition-all duration-300 group-hover:scale-105 group-hover:opacity-55"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-night via-night/70 to-night/30" />
                <div className="relative z-10 flex items-center justify-between">
                  <span
                    className="font-display text-sm font-bold tracking-widest"
                    style={{ color: g.accent_color }}
                  >
                    0{idx + 1}
                  </span>
                  <span
                    className="h-2 w-2 rotate-45"
                    style={{ backgroundColor: g.accent_color }}
                  />
                </div>
                <div className="relative z-10 space-y-3">
                  {GAME_LOGO_BY_SLUG[g.slug] ? (
                    <div className="h-12 flex items-center">
                      <img
                        src={GAME_LOGO_BY_SLUG[g.slug]}
                        alt={g.name}
                        className="max-h-11 max-w-[190px] object-contain object-left drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]"
                      />
                    </div>
                  ) : (
                    <h3 className="font-display font-black text-3xl leading-none text-ivory group-hover:text-brass transition-colors">
                      {g.short_name}
                    </h3>
                  )}
                  <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
                    {g.name}
                  </div>
                  <p className="text-xs text-ivory-muted/90 line-clamp-2 pt-1">{g.description}</p>
                  <div className="pt-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.2em] text-ivory group-hover:text-brass">
                    Enter Circuit <ArrowUpRight className="h-3 w-3" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* ALL OPEN TOURNAMENTS */}
        <section className="space-y-6">
          <div className="flex items-end justify-between border-b brass-hairline pb-4">
            <div>
              <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-brass">
                <span className="h-1 w-1 rounded-full bg-teal" />
                <span>Season 1 Lobbies</span>
              </div>
              <h2 className="font-display font-black text-4xl sm:text-5xl text-ivory leading-none mt-1">
                Open & Live Tournaments
              </h2>
            </div>
            <Link
              href="/tournaments"
              className="text-[11px] font-bold uppercase tracking-[0.18em] text-ivory/75 hover:text-brass"
            >
              View All →
            </Link>
          </div>
          {openTournaments.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {openTournaments.slice(0, 6).map((t) => (
                <TournamentCard key={t.id} tournament={t} />
              ))}
            </div>
          ) : (
            <div className="border brass-hairline bg-night-elevated p-10 text-center text-ivory-muted">
              No active tournaments right now. Check back soon.
            </div>
          )}
        </section>

        {/* OFFICIAL TEAMS SHOWCASE */}
        <section className="space-y-6">
          <div className="flex items-end justify-between border-b brass-hairline pb-4">
            <div>
              <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-brass">
                <span className="h-1 w-1 rounded-full bg-lac" />
                <span>Registered Franchises</span>
              </div>
              <h2 className="font-display font-black text-4xl sm:text-5xl text-ivory leading-none mt-1">
                Featured Teams
              </h2>
            </div>
            <Link
              href="/teams"
              className="text-[11px] font-bold uppercase tracking-[0.18em] text-ivory/75 hover:text-brass"
            >
              All Teams →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {teamsRes.data.slice(0, 4).map((team) => {
              const g = games.find((x) => x.id === team.primary_game_id);
              const accent = g?.accent_color ?? "#C59B45";
              return (
                <Link
                  key={team.id}
                  href={`/teams/${team.slug}`}
                  className="group border brass-hairline bg-night-elevated p-5 space-y-4 transition-colors hover:border-brass"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className="flex h-12 w-12 items-center justify-center border font-display font-black text-base bg-night"
                      style={{ borderColor: accent, color: accent }}
                    >
                      {team.tag}
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-ivory-muted">
                      {team.region}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-2xl leading-none text-ivory group-hover:text-brass transition-colors">
                      {team.name}
                    </h3>
                    <div className="text-[10px] uppercase tracking-[0.18em] text-teal-bright mt-1">
                      {g?.short_name ?? "ESPORTS"}
                    </div>
                  </div>
                  <p className="text-xs text-ivory-muted line-clamp-2">{team.bio}</p>
                </Link>
              );
            })}
          </div>
        </section>

        {/* TOP TEAMS TABLE */}
        <section className="space-y-6">
          <div className="flex items-end justify-between border-b brass-hairline pb-4">
            <div>
              <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-brass">
                <span className="h-1 w-1 rounded-full bg-brass" />
                <span>Live Rankings</span>
              </div>
              <h2 className="font-display font-black text-4xl sm:text-5xl text-ivory leading-none mt-1">
                Top Teams
              </h2>
            </div>
            <Link
              href="/leaderboards"
              className="text-[11px] font-bold uppercase tracking-[0.18em] text-ivory/75 hover:text-brass"
            >
              Full Standings →
            </Link>
          </div>
          <div className="overflow-x-auto border brass-hairline bg-night-elevated">
            <table className="w-full text-left text-sm">
              <thead className="border-b brass-hairline text-[10px] font-bold uppercase tracking-[0.22em] text-ivory-muted">
                <tr>
                  <th className="px-5 py-3.5">Rank</th>
                  <th className="px-5 py-3.5">Squad</th>
                  <th className="px-5 py-3.5">MP</th>
                  <th className="px-5 py-3.5">Wins</th>
                  <th className="px-5 py-3.5">Kills</th>
                  <th className="px-5 py-3.5 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {topTeams.map((row) => (
                  <tr key={row.team_id} className="hover:bg-white/[0.03] transition-colors">
                    <td className="px-5 py-4 font-display text-xl font-black text-brass">
                      #{row.rank}
                    </td>
                    <td className="px-5 py-4">
                      <span className="font-display text-lg font-extrabold text-ivory">
                        {row.team_name}
                      </span>
                      <span className="ml-2 font-mono text-xs text-ivory-muted">
                        [{row.team_tag}]
                      </span>
                    </td>
                    <td className="px-5 py-4 tabular-nums text-ivory-muted">
                      {row.matches_played}
                    </td>
                    <td className="px-5 py-4 tabular-nums text-ivory-muted">{row.wins}</td>
                    <td className="px-5 py-4 tabular-nums text-ivory-muted">{row.kills}</td>
                    <td className="px-5 py-4 text-right font-display text-2xl font-black text-ivory tabular-nums">
                      {row.total_points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* HOW TO JOIN (Edge-to-edge 4-column ruled strip) */}
        <section className="space-y-6">
          <div className="border-b brass-hairline pb-4">
            <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-brass">
              <span className="h-1 w-1 rounded-full bg-lac" />
              <span>Protocol</span>
            </div>
            <h2 className="font-display font-black text-4xl sm:text-5xl text-ivory leading-none mt-1">
              How To Join
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border brass-hairline divide-y sm:divide-y-0 sm:divide-x divide-white/10 bg-night-elevated">
            {howToJoin.map((step, i) => (
              <div key={i} className="p-6 space-y-3">
                <div className="font-display text-4xl font-black text-lac leading-none">
                  0{i + 1}
                </div>
                <p className="text-sm text-ivory/85 leading-relaxed">{step}</p>
              </div>
            ))}
          </div>
        </section>

        {/* LATEST NEWS */}
        <section className="space-y-6">
          <div className="flex items-end justify-between border-b brass-hairline pb-4">
            <div>
              <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-brass">
                <span className="h-1 w-1 rounded-full bg-teal" />
                <span>Dispatches</span>
              </div>
              <h2 className="font-display font-black text-4xl sm:text-5xl text-ivory leading-none mt-1">
                Latest News
              </h2>
            </div>
            <Link
              href="/news"
              className="text-[11px] font-bold uppercase tracking-[0.18em] text-ivory/75 hover:text-brass"
            >
              All News →
            </Link>
          </div>
          <div className="grid md:grid-cols-3 border brass-hairline divide-y md:divide-y-0 md:divide-x divide-white/10 bg-night-elevated">
            {latestNews.map((item) => (
              <Link
                key={item.id}
                href={`/news/${item.slug}`}
                className="group flex flex-col justify-between p-6 hover:bg-night-panel transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em]">
                    <span className="text-teal-bright">{item.category}</span>
                    <span className="text-ivory-muted">
                      {formatIST(item.published_at, { hour: undefined, minute: undefined }).replace(
                        " IST",
                        "",
                      )}
                    </span>
                  </div>
                  <h3 className="font-display font-extrabold text-2xl leading-[1.02] text-ivory group-hover:text-brass transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-xs text-ivory-muted line-clamp-3 leading-relaxed">
                    {item.excerpt}
                  </p>
                </div>
                <div className="mt-6 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.2em] text-ivory group-hover:text-brass">
                  Read More <ArrowUpRight className="h-3 w-3" />
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* GALLERY STRIP */}
        <section className="space-y-6">
          <div className="flex items-end justify-between border-b brass-hairline pb-4">
            <h2 className="font-display font-black text-4xl sm:text-5xl text-ivory leading-none">
              Gallery Archive
            </h2>
            <Link
              href="/gallery"
              className="text-[11px] font-bold uppercase tracking-[0.18em] text-ivory/75 hover:text-brass"
            >
              Open Gallery →
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {galleryPreview.map((g) => (
              <Link
                key={g.id}
                href="/gallery"
                className="group relative overflow-hidden border brass-hairline bg-night"
              >
                <img
                  src={g.thumb_url || g.image_url}
                  alt={g.alt_text}
                  className="aspect-[16/10] w-full object-cover opacity-80 transition-all duration-300 group-hover:scale-105 group-hover:opacity-100"
                />
                <div className="p-3 border-t brass-hairline bg-night-elevated">
                  <div className="text-xs font-bold uppercase tracking-wider text-ivory truncate">
                    {g.title}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* CONTACT SPLIT BANNER */}
        <section className="border brass-hairline bg-night-elevated grid md:grid-cols-12 items-center">
          <div className="md:col-span-8 p-8 sm:p-12 space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-[0.26em] text-brass">
              Hyderabad Organizers
            </div>
            <h2 className="font-display font-black text-3xl sm:text-5xl text-ivory leading-none">
              Hosting a College Scrim or LAN Final?
            </h2>
            <p className="text-sm text-ivory-muted pt-1 max-w-xl">
              Contact the Charminar Arena operations desk for custom brackets, venue support, or
              player disputes.
            </p>
          </div>
          <div className="md:col-span-4 border-t md:border-t-0 md:border-l brass-hairline p-8 flex md:justify-center">
            <Link
              href="/contact"
              className="chamfer-sm inline-flex h-13 items-center gap-2 bg-lac px-9 text-xs font-bold uppercase tracking-[0.18em] text-ivory hover:bg-lac-bright transition-colors"
            >
              Contact Desk <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
