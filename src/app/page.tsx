import {
  getGames,
  getLeaderboardData,
  getNews,
  getTeamIdsForPlayer,
  getTournaments,
} from "@/lib/data";
import { getSessionActor, isStaffRole } from "@/lib/auth";
import { getLatestMatchResultsData, getPortalBundle } from "@/lib/portal-data";
import { getSiteBranding } from "@/lib/site-branding";
import { getSiteSettings, isHomeSectionEnabled, isHrefEnabled } from "@/lib/site-settings";
import {
  FigmaAnnouncements,
  FigmaGamesAndNewsRow,
  FigmaLatestResults,
  FigmaMediaPanel,
  FigmaOverviewRow,
  FigmaPartnersPanel,
  FigmaPointsStandings,
  FigmaSocialPanel,
  FigmaTournamentRoadmap,
  type MatchResultRow,
} from "@/components/home/figma-home-sections";
import { HomeHero, type HomeArena, type HomeNavItem } from "@/components/home/home-hero";
import { HomeScrollReset } from "@/components/home/home-scroll-reset";
import { ScrollReveal } from "@/components/home/motion-primitives";
import { isClerkPublicConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

const HOME_NAV: Array<HomeNavItem & { feature?: string }> = [
  { label: "Tournaments", href: "/tournaments", feature: "tournaments" },
  { label: "Leaderboards", href: "/leaderboards", feature: "leaderboards" },
  { label: "Brackets", href: "/brackets", feature: "brackets" },
  { label: "Schedule (IST)", href: "/schedule", feature: "schedule" },
  { label: "Teams", href: "/teams", feature: "teams" },
  { label: "Players", href: "/players", feature: "players" },
  { label: "Media & Videos", href: "/media", feature: "media" },
  { label: "About Us", href: "/about" },
  { label: "Contact", href: "/contact" },
];

type RawScoreRow = {
  id: string;
  tournament_id: string;
  match_id: string;
  placement: number;
  kills: number;
  placement_points: number;
  total_points: number;
  team?: { name?: string } | Array<{ name?: string }> | null;
  match?:
    | { title?: string; stage?: string }
    | Array<{ title?: string; stage?: string }>
    | null;
};

function firstRel<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string }>;
}) {
  const sp = await searchParams;
  const wantPreview = sp.preview === "1";

  const [
    portal,
    settings,
    branding,
    gamesRes,
    tournamentsRes,
    leaderboardRes,
    newsRes,
    resultsRes,
    actor,
  ] = await Promise.all([
    getPortalBundle(wantPreview),
    getSiteSettings(),
    getSiteBranding(),
    getGames(),
    getTournaments(),
    getLeaderboardData(),
    getNews(),
    getLatestMatchResultsData(),
    getSessionActor(),
  ]);
  const viewerTeamIds = actor?.playerId ? await getTeamIdsForPlayer(actor.playerId) : [];

  const features = settings.features;
  const homeNavItems: HomeNavItem[] = HOME_NAV.filter(
    (item) =>
      !item.feature || features[item.feature as keyof typeof features] !== false,
  ).map(({ label, href }) => ({ label, href }));
  const games = gamesRes.data;
  const allTournaments = tournamentsRes.data;
  const featuredTournaments = allTournaments.filter(
    (t) => t.status === "live" || t.status === "registration_open",
  );
  const displayTournaments =
    featuredTournaments.length > 0 ? featuredTournaments : allTournaments;

  const tournamentTitleById = new Map<string, string>(
    allTournaments.map((t) => [t.id, t.title]),
  );

  const matchResults: MatchResultRow[] = (
    (resultsRes.scores ?? []) as unknown as RawScoreRow[]
  ).map((row) => {
    const team = firstRel(row.team);
    const match = firstRel(row.match);
    return {
      id: row.id,
      tournamentId: row.tournament_id,
      tournamentTitle:
        tournamentTitleById.get(row.tournament_id) ?? "Tournament",
      stage: match?.stage ?? "Stage",
      matchId: row.match_id,
      matchTitle: match?.title ?? "Match",
      teamName: team?.name ?? "Team",
      placement: Number(row.placement ?? 0),
      placementPoints: Number(row.placement_points ?? 0),
      kills: Number(row.kills ?? 0),
      totalPoints: Number(row.total_points ?? 0),
    };
  });

  const showSection = (key: string) =>
    portal.allowDrafts || isHomeSectionEnabled(key, features);

  const activeCountsByGame: Record<string, number> = {};
  for (const t of displayTournaments) {
    const slug = t.game?.slug;
    if (!slug) continue;
    activeCountsByGame[slug] = (activeCountsByGame[slug] ?? 0) + 1;
  }

  const homeArenas: HomeArena[] = games
    .filter((g) => g.active !== false)
    .map((g, i) => ({
      slug: g.slug,
      label: g.short_name || g.name,
      accent: ["#f0a02c", "#f8bf59", "#dc8424", "#e8a54a"][i % 4]!,
    }));

  const safeBanners = portal.banners.map((b) => ({
    ...b,
    cta_url: b.cta_url && isHrefEnabled(b.cta_url, features) ? b.cta_url : "/tournaments",
    link_url: b.link_url && isHrefEnabled(b.link_url, features) ? b.link_url : "/tournaments",
  }));

  return (
    <div className="w-full overflow-x-clip bg-surface text-fg">
      <HomeScrollReset />
      {portal.allowDrafts ? (
        <div className="border-b border-crimson bg-surface-stage px-6 py-2 text-center text-xs font-display font-bold uppercase tracking-[0.16em] text-fg-on-stage">
          Admin Draft Preview Active — Showing hidden &amp; draft CMS items
        </div>
      ) : null}

      <HomeHero
        branding={branding}
        navItems={homeNavItems}
        games={homeArenas}
        clerkEnabled={isClerkPublicConfigured()}
        isSignedIn={Boolean(actor)}
        playerHandle={actor?.playerHandle ?? null}
        isAdmin={isStaffRole(actor?.role)}
        activeCountsByGame={activeCountsByGame}
      />

      <div className="px-4 lg:px-[42px] py-4 grid gap-4">
        {showSection("hero") && (safeBanners.length > 0 || displayTournaments.length > 0) ? (
          <ScrollReveal className="min-w-0">
            <FigmaAnnouncements banners={safeBanners} tournaments={displayTournaments} />
          </ScrollReveal>
        ) : null}

        <ScrollReveal className="min-w-0">
          <FigmaOverviewRow
            tournaments={displayTournaments}
            seasonStandings={portal.standings}
            overallRows={leaderboardRes.rows}
            games={games}
            sections={portal.sections}
            branding={branding}
            showLeaderboards={features.leaderboards}
            viewerTeamIds={viewerTeamIds}
          />
        </ScrollReveal>

        {showSection("series") && features.schedule ? (
          <ScrollReveal className="min-w-0">
            <FigmaTournamentRoadmap
              sections={portal.sections}
              branding={branding}
            />
          </ScrollReveal>
        ) : null}

        <ScrollReveal className="min-w-0">
          <FigmaGamesAndNewsRow
            games={games}
            news={newsRes.data}
            sections={portal.sections}
            branding={branding}
            activeCountsByGame={activeCountsByGame}
            showGames={showSection("games")}
            showNews={showSection("news")}
          />
        </ScrollReveal>

        {showSection("standings") && features.standings ? (
          <ScrollReveal className="min-w-0">
            <FigmaPointsStandings
              standings={portal.standings}
              games={games}
              sections={portal.sections}
              branding={branding}
              viewerTeamIds={viewerTeamIds}
            />
          </ScrollReveal>
        ) : null}

        {showSection("results") && features.results ? (
          <ScrollReveal className="min-w-0">
            <FigmaLatestResults
              results={matchResults}
              sections={portal.sections}
              branding={branding}
            />
          </ScrollReveal>
        ) : null}

        {showSection("media") && features.media ? (
          <ScrollReveal className="min-w-0">
            <FigmaMediaPanel
              videos={portal.videos}
              tournaments={allTournaments}
              games={games}
              sections={portal.sections}
              branding={branding}
            />
          </ScrollReveal>
        ) : null}

        {showSection("social") && features.social ? (
          <ScrollReveal className="min-w-0">
            <FigmaSocialPanel
              links={portal.socialLinks}
              posts={portal.socialPosts}
              sections={portal.sections}
            />
          </ScrollReveal>
        ) : null}

        {showSection("partners") && features.partners ? (
          <ScrollReveal className="min-w-0">
            <FigmaPartnersPanel
              partners={portal.partners}
              sections={portal.sections}
            />
          </ScrollReveal>
        ) : null}
      </div>
    </div>
  );
}
