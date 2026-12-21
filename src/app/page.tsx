import Link from "next/link";
import { ArrowRight, Crosshair, Shield, Trophy } from "lucide-react";
import {
  getGallery,
  getGames,
  getLeaderboardData,
  getNews,
  getPageContent,
  getTournaments,
} from "@/lib/data";
import { formatIST } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ArchFrame, SectionHeading } from "@/components/ui/arch-frame";
import { SampleBanner } from "@/components/ui/sample-banner";
import { LottieEmblem } from "@/components/ui/lottie-emblem";
import { HeroCountdown, HeroTitleReveal } from "@/components/home/hero-countdown";
import { TournamentCard } from "@/components/tournaments/tournament-card";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [gamesRes, tournamentsRes, leaderboardRes, newsRes, galleryRes, contentRes] =
    await Promise.all([
      getGames(),
      getTournaments(),
      getLeaderboardData(),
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
    "Register your solo, duo, or squad lineup and accept the rules.",
    "Track approval and copy private room IDs inside My Matches.",
  ];

  return (
    <div className="space-y-24 pb-10">
      {/* Hero section — floats transparently over the persistent 3D Charminar arch & trophy */}
      <section className="relative mx-auto flex min-h-[82vh] max-w-7xl flex-col justify-end px-4 pb-12 pt-20 sm:px-6">
        <div className="max-w-2xl space-y-6 bg-gradient-to-r from-night/90 via-night/60 to-transparent p-5 sm:p-8 border-l-2 border-brass">
          <div className="flex items-center gap-3">
            <LottieEmblem size={38} />
            <span className="text-xs font-semibold uppercase tracking-[0.24em] text-ivory-muted">
              Free Entry · Season 1 · Hyderabad
            </span>
          </div>

          <HeroTitleReveal
            title={contentRes.content?.title ?? "CHARMINAR ARENA"}
            subtitle={contentRes.content?.subtitle ?? "HYDERABAD'S NIGHT CIRCUIT"}
          />

          <p className="max-w-xl text-base sm:text-lg text-ivory/85">
            {homeBody.tagline ??
              "Four minarets. Four titles. Drag the trophy inside the arch, click any minaret to enter its circuit, or scroll to fly through the night arena."}
          </p>

          {nextTournament ? (
            <HeroCountdown
              targetIso={nextTournament.starts_at}
              label={nextTournament.game?.short_name ?? "Next Event"}
            />
          ) : null}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button asChild variant="primary" size="lg">
              <Link
                href={
                  nextTournament ? `/register/${nextTournament.slug}` : "/tournaments"
                }
              >
                Register Now <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/tournaments">Explore Tournaments</Link>
            </Button>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-24 px-4 sm:px-6">
        <SampleBanner show={tournamentsRes.meta.isSampleMode} />

        {/* Open Tournaments */}
        <section className="space-y-8">
          <SectionHeading
            eyebrow="Active Lobbies"
            title="Open & Live Tournaments"
            description="Verified slots enforced inside PostgreSQL with zero duplicate players per tournament."
            action={
              <Button asChild variant="outline" size="sm">
                <Link href="/tournaments">View All</Link>
              </Button>
            }
          />
          {openTournaments.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {openTournaments.slice(0, 6).map((t) => (
                <TournamentCard key={t.id} tournament={t} />
              ))}
            </div>
          ) : (
            <div className="border brass-hairline bg-night-elevated/80 p-10 text-center text-ivory-muted">
              No active tournaments right now. Check back soon or explore past standings.
            </div>
          )}
        </section>

        {/* Four Games (mapped to the 4 minarets) */}
        <section className="space-y-8">
          <SectionHeading
            eyebrow="Four Minarets"
            title="Competitive Titles"
            description="Each corner minaret in the 3D arena corresponds to one featured mobile esports circuit."
          />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {games.map((g, idx) => (
              <Link key={g.id} href={`/tournaments?game=${g.slug}`} className="group block">
                <ArchFrame
                  accent={idx === 0 ? "brass" : idx === 1 ? "lac" : idx === 2 ? "teal" : "ivory"}
                  className="h-full pt-10 text-center group-hover:bg-night-panel/95"
                >
                  <div
                    className="mx-auto mb-4 flex h-12 w-12 items-center justify-center border font-display text-sm"
                    style={{ borderColor: g.accent_color, color: g.accent_color }}
                  >
                    0{idx + 1}
                  </div>
                  <h3 className="font-display text-lg text-ivory group-hover:text-brass transition-colors">
                    {g.short_name}
                  </h3>
                  <div className="mt-1 text-[11px] uppercase tracking-[0.18em] text-ivory-muted">
                    {g.name}
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-ivory-muted">{g.description}</p>
                  <div className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-brass">
                    Enter Minaret <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </ArchFrame>
              </Link>
            ))}
          </div>
        </section>

        {/* Top Teams Snapshot */}
        <section className="space-y-8">
          <SectionHeading
            eyebrow="Standings"
            title="Top Teams"
            description="Automatic placement + kill points calculation with configurable tie-breakers."
            action={
              <Button asChild variant="outline" size="sm">
                <Link href="/leaderboards">Full Leaderboards</Link>
              </Button>
            }
          />
          <div className="overflow-x-auto border brass-hairline bg-night-elevated/90">
            <table className="w-full text-left text-sm">
              <thead className="border-b brass-hairline text-[11px] uppercase tracking-[0.18em] text-brass">
                <tr>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Team</th>
                  <th className="px-4 py-3">Matches</th>
                  <th className="px-4 py-3">Wins</th>
                  <th className="px-4 py-3">Kills</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {topTeams.map((row) => (
                  <tr key={row.team_id} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3.5 font-display text-brass">#{row.rank}</td>
                    <td className="px-4 py-3.5">
                      <span className="font-semibold text-ivory">{row.team_name}</span>
                      <span className="ml-2 text-xs text-ivory-muted">[{row.team_tag}]</span>
                    </td>
                    <td className="px-4 py-3.5 text-ivory-muted tabular-nums">
                      {row.matches_played}
                    </td>
                    <td className="px-4 py-3.5 text-ivory-muted tabular-nums">{row.wins}</td>
                    <td className="px-4 py-3.5 text-ivory-muted tabular-nums">{row.kills}</td>
                    <td className="px-4 py-3.5 text-right font-display text-ivory tabular-nums">
                      {row.total_points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* How to Join */}
        <section className="space-y-8">
          <SectionHeading
            eyebrow="Deployment Protocol"
            title="How to Join"
            description="Built for fast mobile sign-up and fair play verification."
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {howToJoin.map((step, i) => (
              <div key={i} className="chamfer-sm border brass-hairline bg-night-elevated/88 p-5">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-display text-2xl text-brass">0{i + 1}</span>
                  {i === 0 ? (
                    <Shield className="h-5 w-5 text-teal" />
                  ) : i === 2 ? (
                    <Crosshair className="h-5 w-5 text-lac" />
                  ) : (
                    <Trophy className="h-5 w-5 text-brass" />
                  )}
                </div>
                <p className="text-sm text-ivory/85 leading-relaxed">{step}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Latest News */}
        <section className="space-y-8">
          <SectionHeading
            eyebrow="Broadcast"
            title="Latest News"
            action={
              <Button asChild variant="outline" size="sm">
                <Link href="/news">All Dispatches</Link>
              </Button>
            }
          />
          <div className="grid gap-6 md:grid-cols-3">
            {latestNews.map((item) => (
              <Link
                key={item.id}
                href={`/news/${item.slug}`}
                className="chamfer-sm group flex flex-col justify-between border brass-hairline bg-night-elevated/88 p-5 hover:border-brass"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em]">
                    <span className="text-teal-bright font-semibold">{item.category}</span>
                    <span className="text-ivory-muted">
                      {formatIST(item.published_at, { hour: undefined, minute: undefined })}
                    </span>
                  </div>
                  <h3 className="font-display text-lg text-ivory group-hover:text-brass transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-sm text-ivory-muted line-clamp-3">{item.excerpt}</p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-brass">
                  Read Dispatch <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Gallery Preview */}
        <section className="space-y-8">
          <SectionHeading
            eyebrow="Visual Archive"
            title="Gallery Preview"
            action={
              <Button asChild variant="outline" size="sm">
                <Link href="/gallery">Open Gallery</Link>
              </Button>
            }
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {galleryPreview.map((g) => (
              <Link
                key={g.id}
                href="/gallery"
                className="group relative overflow-hidden border brass-hairline bg-night"
              >
                <img
                  src={g.thumb_url || g.image_url}
                  alt={g.alt_text}
                  className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="p-3">
                  <div className="text-xs font-semibold text-ivory truncate">{g.title}</div>
                  <div className="text-[11px] text-ivory-muted truncate">{g.album_title}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Contact CTA */}
        <section className="chamfer border brass-hairline bg-gradient-to-r from-night-elevated via-night-panel to-night-elevated p-8 sm:p-12 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2 max-w-xl">
            <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-brass">
              Hyderabad Organizers
            </div>
            <h2 className="font-display text-2xl sm:text-3xl text-ivory">
              Hosting a College Scrim or LAN Final?
            </h2>
            <p className="text-sm text-ivory-muted">
              Reach the Charminar Arena desk for custom brackets, venue coordination, or player
              support.
            </p>
          </div>
          <Button asChild variant="brass" size="lg">
            <Link href="/contact">Contact Desk</Link>
          </Button>
        </section>
      </div>
    </div>
  );
}
