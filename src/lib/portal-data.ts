import { getSessionActor, isStaffRole } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { getServiceSupabase } from "@/lib/supabase";
import type {
  HomeBanner,
  HomeSection,
  LegalPage,
  MediaVideo,
  PartnerItem,
  Season,
  SeasonStanding,
  SiteNavItem,
  SocialLink,
  SocialPost,
} from "@/lib/types";

const DEFAULT_SEASONS: Season[] = [
  {
    id: "b0000000-0000-4000-8000-000000000001",
    slug: "season-1-2026",
    name: "Deccan Vanguard",
    description:
      "Flagship Hyderabad competitive split spanning Qualifiers, Semifinals, and Grand Finals across four titles.",
    start_date: null,
    end_date: null,
    is_active: true,
    sort_order: 1,
    is_visible: true,
    publish_status: "published",
    is_sample: true,
  },
];

const DEFAULT_BANNERS: HomeBanner[] = [
  {
    id: "c0000000-0000-4000-8000-000000000001",
    eyebrow: "EVERY MATCH. EVERY MOMENT. LEGENDARY.",
    headline: "Battle Beyond Limits",
    subheadline: "The ultimate showdown of champions.\nOne arena. Infinite glory.",
    image_url: "",
    link_url: "/tournaments",
    cta_label: "Register now",
    cta_url: "/tournaments",
    secondary_cta_label: "Watch Live",
    secondary_cta_url: "/media",
    sort_order: 1,
    is_visible: true,
    publish_status: "published",
    is_sample: true,
  },
  {
    id: "c0000000-0000-4000-8000-000000000002",
    eyebrow: "CHAMPIONSHIP SERIES",
    headline: "Championship Series Grand Finals - 27 May",
    subheadline: "Top 16 teams. One trophy. Live at Charminar Arena.",
    image_url: "",
    link_url: "/tournaments",
    cta_label: "Register now",
    cta_url: "/tournaments",
    secondary_cta_label: "Latest Results",
    secondary_cta_url: "/leaderboards",
    sort_order: 2,
    is_visible: true,
    publish_status: "published",
    is_sample: true,
  },
  {
    id: "c0000000-0000-4000-8000-000000000003",
    eyebrow: "FREE FIRE MAX · OPEN CUP",
    headline: "Emerald Drop Clash Cup",
    subheadline: "High-tempo Clash Squad & BR lobbies built for Hyderabad squads.",
    image_url: "",
    link_url: "/tournaments?game=free-fire-max",
    cta_label: "Register now",
    cta_url: "/tournaments?game=free-fire-max",
    secondary_cta_label: "Schedule",
    secondary_cta_url: "/schedule",
    sort_order: 3,
    is_visible: true,
    publish_status: "published",
    is_sample: true,
  },
  {
    id: "c0000000-0000-4000-8000-000000000004",
    eyebrow: "FARLIGHT 84 · SHOWDOWN",
    headline: "Skyfall Clash Open",
    subheadline: "Jetpack mobility meets tactical squad control across every match day.",
    image_url: "",
    link_url: "/tournaments?game=farlight-84",
    cta_label: "Browse Lobbies",
    cta_url: "/tournaments?game=farlight-84",
    secondary_cta_label: "Leaderboards",
    secondary_cta_url: "/leaderboards",
    sort_order: 4,
    is_visible: true,
    publish_status: "published",
    is_sample: true,
  },
];

const DEFAULT_SECTIONS: HomeSection[] = [
  { id: "s1", section_key: "hero", eyebrow: "FLAGSHIP OPEN", title: "Announcement Hero", subtitle: "", cta_label: "Register now", cta_href: "/tournaments", sort_order: 1, is_visible: true, publish_status: "published", config: {} },
  { id: "s2", section_key: "countdown", eyebrow: "NEXT LOBBY LOCK", title: "Next Tournament Countdown", subtitle: "", cta_label: "Lock Slot", cta_href: "/tournaments", sort_order: 2, is_visible: true, publish_status: "published", config: {} },
  { id: "s3", section_key: "partners", eyebrow: "FEATURED ROSTERS", title: "Partner Teams & Sponsors", subtitle: "Featured competing organizations and community supporters.", cta_label: "All Teams", cta_href: "/teams", sort_order: 3, is_visible: true, publish_status: "published", config: {} },
  { id: "s4", section_key: "standings", eyebrow: "ROAD TO FINALS", title: "Season Points Standings", subtitle: "Switch events and game tabs to track cumulative championship points.", cta_label: "Full Leaderboards", cta_href: "/leaderboards", sort_order: 4, is_visible: true, publish_status: "published", config: {} },
  { id: "s5", section_key: "results", eyebrow: "MATCH CENTER", title: "Latest Match Results", subtitle: "Filter by tournament, stage, and match to inspect placement and kills.", cta_label: "Brackets", cta_href: "/brackets", sort_order: 5, is_visible: true, publish_status: "published", config: {} },
  { id: "s6", section_key: "series", eyebrow: "COMPETITIVE ROADMAP", title: "Splits & Tournament Stages", subtitle: "Qualifiers, Semifinals, and Grand Finals grouped by championship split.", cta_label: "All Tournaments", cta_href: "/tournaments", sort_order: 6, is_visible: true, publish_status: "published", config: {} },
  { id: "s7", section_key: "games", eyebrow: "FOUR MINARETS", title: "Competitive Titles", subtitle: "Pick a game title to browse upcoming lobbies and rulesets.", cta_label: "Browse All", cta_href: "/tournaments", sort_order: 7, is_visible: true, publish_status: "published", config: {} },
  { id: "s8", section_key: "media", eyebrow: "HIGHLIGHTS & VODS", title: "Media & Videos", subtitle: "Watch tournament replays and highlights filtered by game.", cta_label: "All Media", cta_href: "/media", sort_order: 8, is_visible: true, publish_status: "published", config: {} },
  { id: "s9", section_key: "news", eyebrow: "DISPATCHES", title: "Latest News", subtitle: "Official announcements, rule updates, and platform patches.", cta_label: "All News", cta_href: "/news", sort_order: 9, is_visible: true, publish_status: "published", config: {} },
  { id: "s10", section_key: "social", eyebrow: "COMMUNITY FEED", title: "Follow Charminar Arena", subtitle: "Latest updates across YouTube, Instagram, X, and Discord.", cta_label: "Contact Desk", cta_href: "/contact", sort_order: 10, is_visible: true, publish_status: "published", config: {} },
  { id: "s11", section_key: "gallery", eyebrow: "VISUAL ARCHIVE", title: "Gallery Archive", subtitle: "", cta_label: "Open Gallery", cta_href: "/gallery", sort_order: 11, is_visible: true, publish_status: "published", config: {} },
  { id: "s12", section_key: "how_to_join", eyebrow: "PROTOCOL", title: "How To Join", subtitle: "", cta_label: null, cta_href: null, sort_order: 12, is_visible: true, publish_status: "published", config: {} },
  { id: "s13", section_key: "contact", eyebrow: "HYDERABAD ORGANIZERS", title: "Hosting a College Scrim or LAN Final?", subtitle: "Contact the operations desk for custom brackets or venue support.", cta_label: "Contact Desk", cta_href: "/contact", sort_order: 13, is_visible: true, publish_status: "published", config: {} },
];

const DEFAULT_PARTNERS: PartnerItem[] = [
  { id: "d1", name: "Deccan Ronin", kind: "partner_team", logo_url: null, badge_text: "DRN", link_url: "/teams/deccan-ronin", team_id: "40000000-0000-4000-8000-000000000001", sort_order: 1, is_visible: true, publish_status: "published", is_sample: true },
  { id: "d2", name: "Charminar Vanguard", kind: "partner_team", logo_url: null, badge_text: "CMV", link_url: "/teams/charminar-vanguard", team_id: "40000000-0000-4000-8000-000000000002", sort_order: 2, is_visible: true, publish_status: "published", is_sample: true },
  { id: "d3", name: "Golconda Crimson", kind: "partner_team", logo_url: null, badge_text: "GLC", link_url: "/teams/golconda-crimson", team_id: "40000000-0000-4000-8000-000000000003", sort_order: 3, is_visible: true, publish_status: "published", is_sample: true },
  { id: "d4", name: "Pearl City Pulse", kind: "partner_team", logo_url: null, badge_text: "PCP", link_url: "/teams/pearl-city-pulse", team_id: "40000000-0000-4000-8000-000000000004", sort_order: 4, is_visible: true, publish_status: "published", is_sample: true },
  { id: "d5", name: "Old City LAN Hub [Sample]", kind: "sponsor", logo_url: null, badge_text: "OCLH", link_url: "/contact", team_id: null, sort_order: 5, is_visible: true, publish_status: "published", is_sample: true },
  { id: "d6", name: "Deccan Fiber Gaming [Sample]", kind: "sponsor", logo_url: null, badge_text: "DFG", link_url: "/contact", team_id: null, sort_order: 6, is_visible: true, publish_status: "published", is_sample: true },
];

const DEFAULT_STANDINGS: SeasonStanding[] = [
  { id: "e1", season_id: "b0000000-0000-4000-8000-000000000001", game_id: "10000000-0000-4000-8000-000000000001", series_name: "Charminar Crown", team_id: "40000000-0000-4000-8000-000000000001", team_name: "Deccan Ronin", team_tag: "DRN", season_points: 124, matches_played: 6, wins: 3, kills: 44, sort_order: 1, is_visible: true, publish_status: "published", is_sample: true },
  { id: "e2", season_id: "b0000000-0000-4000-8000-000000000001", game_id: "10000000-0000-4000-8000-000000000001", series_name: "Charminar Crown", team_id: "40000000-0000-4000-8000-000000000003", team_name: "Golconda Crimson", team_tag: "GLC", season_points: 108, matches_played: 6, wins: 2, kills: 37, sort_order: 2, is_visible: true, publish_status: "published", is_sample: true },
  { id: "e3", season_id: "b0000000-0000-4000-8000-000000000001", game_id: "10000000-0000-4000-8000-000000000002", series_name: "Crimson Arch Open", team_id: "40000000-0000-4000-8000-000000000002", team_name: "Charminar Vanguard", team_tag: "CMV", season_points: 95, matches_played: 5, wins: 3, kills: 31, sort_order: 1, is_visible: true, publish_status: "published", is_sample: true },
  { id: "e4", season_id: "b0000000-0000-4000-8000-000000000001", game_id: "10000000-0000-4000-8000-000000000003", series_name: "Emerald Drop Cup", team_id: "40000000-0000-4000-8000-000000000003", team_name: "Golconda Crimson", team_tag: "GLC", season_points: 88, matches_played: 4, wins: 2, kills: 29, sort_order: 1, is_visible: true, publish_status: "published", is_sample: true },
  { id: "e5", season_id: "b0000000-0000-4000-8000-000000000001", game_id: "10000000-0000-4000-8000-000000000004", series_name: "Skyfall Clash", team_id: "40000000-0000-4000-8000-000000000004", team_name: "Pearl City Pulse", team_tag: "PCP", season_points: 82, matches_played: 4, wins: 2, kills: 26, sort_order: 1, is_visible: true, publish_status: "published", is_sample: true },
];

const DEFAULT_VIDEOS: MediaVideo[] = [
  { id: "v1", title: "Deccan Vanguard Reveal Teaser [Sample Slot]", description: "Replace in Admin → Media with your official YouTube video.", youtube_url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ", youtube_video_id: "aqz-KE-bpKQ", game_id: "10000000-0000-4000-8000-000000000001", tournament_id: "50000000-0000-4000-8000-000000000001", category: "Highlights", published_at: new Date().toISOString(), sort_order: 1, is_visible: true, publish_status: "published", is_sample: true },
  { id: "v2", title: "COD:M Semifinals Replay Slot [Sample Slot]", description: "Replace with your Search & Destroy match VOD.", youtube_url: "https://www.youtube.com/watch?v=M7lc1UVf-VE", youtube_video_id: "M7lc1UVf-VE", game_id: "10000000-0000-4000-8000-000000000002", tournament_id: "50000000-0000-4000-8000-000000000002", category: "VOD", published_at: new Date().toISOString(), sort_order: 2, is_visible: true, publish_status: "published", is_sample: true },
];

const DEFAULT_SOCIAL_LINKS: SocialLink[] = [
  { id: "sl1", platform: "youtube", label: "YouTube", handle: "@CharminarArena", url: "https://youtube.com", sort_order: 1, is_visible: true, publish_status: "published" },
  { id: "sl2", platform: "instagram", label: "Instagram", handle: "@charminararena", url: "https://instagram.com", sort_order: 2, is_visible: true, publish_status: "published" },
  { id: "sl3", platform: "x", label: "X", handle: "@CharminarArena", url: "https://x.com", sort_order: 3, is_visible: true, publish_status: "published" },
  { id: "sl4", platform: "discord", label: "Discord", handle: "Charminar Arena HQ", url: "https://discord.com", sort_order: 4, is_visible: true, publish_status: "published" },
];

const DEFAULT_SOCIAL_POSTS: SocialPost[] = [
  { id: "sp1", platform: "instagram", author_handle: "@charminararena", caption: "Deccan Vanguard Hyderabad registrations are live! Free entry across all 4 minarets. [Sample Post]", image_url: "/art/card-bgmi.jpg", post_url: "https://instagram.com", posted_at: new Date().toISOString(), sort_order: 1, is_visible: true, publish_status: "published", is_sample: true },
  { id: "sp2", platform: "x", author_handle: "@CharminarArena", caption: "Room IDs unlock exclusively inside My Matches after admin approval. Fair play first. [Sample Post]", image_url: "/art/card-codm.jpg", post_url: "https://x.com", posted_at: new Date().toISOString(), sort_order: 2, is_visible: true, publish_status: "published", is_sample: true },
  { id: "sp3", platform: "youtube", author_handle: "@CharminarArena", caption: "Subscribe for full Grand Finals live streams, highlights, and MVP breakdowns. [Sample Post]", image_url: "/art/card-ffmax.jpg", post_url: "https://youtube.com", posted_at: new Date().toISOString(), sort_order: 3, is_visible: true, publish_status: "published", is_sample: true },
];

const DEFAULT_NAV: SiteNavItem[] = [
  { id: "n1", location: "header", label: "Home", href: "/", sort_order: 1, is_visible: true, publish_status: "published" },
  { id: "n2", location: "header", label: "Tournaments", href: "/tournaments", sort_order: 2, is_visible: true, publish_status: "published" },
  { id: "n3", location: "header", label: "Leaderboards", href: "/leaderboards", sort_order: 3, is_visible: true, publish_status: "published" },
  { id: "n4", location: "header", label: "Brackets", href: "/brackets", sort_order: 4, is_visible: true, publish_status: "published" },
  { id: "n5", location: "header", label: "Teams", href: "/teams", sort_order: 5, is_visible: true, publish_status: "published" },
  { id: "n6", location: "header", label: "Players", href: "/players", sort_order: 6, is_visible: true, publish_status: "published" },
  { id: "n7", location: "header", label: "Media", href: "/media", sort_order: 7, is_visible: true, publish_status: "published" },
  { id: "n8", location: "header", label: "News", href: "/news", sort_order: 8, is_visible: true, publish_status: "published" },
  { id: "n9", location: "footer_arena", label: "Tournaments", href: "/tournaments", sort_order: 1, is_visible: true, publish_status: "published" },
  { id: "n10", location: "footer_arena", label: "Leaderboards", href: "/leaderboards", sort_order: 2, is_visible: true, publish_status: "published" },
  { id: "n11", location: "footer_arena", label: "Brackets", href: "/brackets", sort_order: 3, is_visible: true, publish_status: "published" },
  { id: "n12", location: "footer_arena", label: "Schedule (IST)", href: "/schedule", sort_order: 4, is_visible: true, publish_status: "published" },
  { id: "n13", location: "footer_arena", label: "Teams & Players", href: "/teams", sort_order: 5, is_visible: true, publish_status: "published" },
  { id: "n14", location: "footer_arena", label: "Media & Videos", href: "/media", sort_order: 6, is_visible: true, publish_status: "published" },
  { id: "n15", location: "footer_legal", label: "Privacy Policy", href: "/privacy", sort_order: 1, is_visible: true, publish_status: "published" },
  { id: "n16", location: "footer_legal", label: "Terms of Service", href: "/terms", sort_order: 2, is_visible: true, publish_status: "published" },
  { id: "n17", location: "footer_legal", label: "Cookie Policy", href: "/cookies", sort_order: 3, is_visible: true, publish_status: "published" },
  { id: "n18", location: "footer_legal", label: "Contact", href: "/contact", sort_order: 4, is_visible: true, publish_status: "published" },
];

const DEFAULT_LEGAL: Record<string, LegalPage> = {
  privacy: {
    id: "lp1",
    slug: "privacy",
    title: "Privacy Policy",
    subtitle: "How Charminar Arena protects personal data, minor participants, and room credentials.",
    body_md:
      "### 1. Data We Collect\nWe use Clerk for authentication and never store or handle account passwords ourselves. Tournament registration collects team name, in-game names, in-game IDs, and captain phone strictly for lobby verification.\n\n### 2. Strictly Private Fields\nPhone numbers, emails, and guardian names are never displayed publicly. Room passwords are encrypted at rest using AES-256-GCM and decrypted solely for approved participants after release.\n\n### 3. Players Under 18\nParticipants under 18 must declare minor status and submit parent or guardian consent before registering.",
    effective_date: "2026-12-01",
    sort_order: 1,
    is_visible: true,
    publish_status: "published",
  },
  terms: {
    id: "lp2",
    slug: "terms",
    title: "Terms of Service",
    subtitle: "Fair-play rules and community guidelines for Charminar Arena.",
    body_md:
      "### 1. Eligibility & Conduct\nCharminar Arena hosts community esports competitions near Hyderabad. Cheating, unauthorized emulators, account sharing, harassment, or exploiting bugs results in disqualification.\n\n### 2. Registration Integrity\nEach player and in-game ID may appear on only one active roster per tournament.\n\n### 3. Free Entry Events\nCurrent open tournaments carry free entry (₹0). No payment is collected.\n\n### 4. Independent Platform\nCharminar Arena is not affiliated with or endorsed by KRAFTON, Activision, Garena, or Farlight Games.",
    effective_date: "2026-12-01",
    sort_order: 2,
    is_visible: true,
    publish_status: "published",
  },
  cookies: {
    id: "lp3",
    slug: "cookies",
    title: "Cookie Policy",
    subtitle: "How essential cookies, preferences, and optional YouTube embeds behave.",
    body_md:
      "### 1. Essential Cookies\nAuthentication sessions (via Clerk) and CSRF protection require essential cookies to keep your account secure.\n\n### 2. Device Preferences\nYour device stores Lite/3D mode, Music/SFX mute states, and cookie consent choices locally in your browser.\n\n### 3. Optional Media Embeds (YouTube)\nVideos use privacy-enhanced `youtube-nocookie.com` embeds. When YouTube embeds are turned off in Cookie Settings, video cards show a static preview until you click to load.",
    effective_date: "2026-12-01",
    sort_order: 3,
    is_visible: true,
    publish_status: "published",
  },
};

async function canPreviewDrafts(previewFlag?: boolean): Promise<boolean> {
  if (!previewFlag) return false;
  const actor = await getSessionActor();
  return isStaffRole(actor?.role);
}

async function queryPortalTable<T>(
  table: string,
  fallback: T[],
  options?: { allowDrafts?: boolean; orderBy?: string },
): Promise<{ data: T[]; needsMigration: boolean }> {
  if (!isSupabaseConfigured()) {
    return { data: fallback, needsMigration: true };
  }
  const sb = getServiceSupabase();
  let query = sb
    .from(table)
    .select("*")
    .order(options?.orderBy ?? "sort_order", { ascending: true });

  if (!options?.allowDrafts) {
    query = query.eq("publish_status", "published").eq("is_visible", true);
  }

  const { data, error } = await query;
  if (error) {
    // Graceful fallback before 0003_esports_portal.sql is pasted into Supabase
    return { data: fallback, needsMigration: true };
  }
  const active = (
    (data ?? []) as Array<T & { deleted_at?: string | null; is_sample?: boolean }>
  ).filter((r) => !r.deleted_at && (options?.allowDrafts || r.is_sample !== true));
  return { data: active as T[], needsMigration: false };
}

export async function getPortalBundle(preview?: boolean) {
  const allowDrafts = await canPreviewDrafts(preview);
  const [seasons, banners, sections, partners, standings, videos, socialLinks, socialPosts] =
    await Promise.all([
      queryPortalTable<Season>("seasons", DEFAULT_SEASONS, { allowDrafts }),
      queryPortalTable<HomeBanner>("home_banners", DEFAULT_BANNERS, { allowDrafts }),
      queryPortalTable<HomeSection>("home_sections", DEFAULT_SECTIONS, { allowDrafts }),
      queryPortalTable<PartnerItem>("partners", DEFAULT_PARTNERS, { allowDrafts }),
      queryPortalTable<SeasonStanding>("season_standings", DEFAULT_STANDINGS, { allowDrafts }),
      queryPortalTable<MediaVideo>("media_videos", DEFAULT_VIDEOS, { allowDrafts }),
      queryPortalTable<SocialLink>("social_links", DEFAULT_SOCIAL_LINKS, { allowDrafts }),
      queryPortalTable<SocialPost>("social_posts", DEFAULT_SOCIAL_POSTS, { allowDrafts }),
    ]);

  return {
    allowDrafts,
    needsMigration: banners.needsMigration || sections.needsMigration,
    seasons: seasons.data,
    banners: banners.data,
    sections: sections.data,
    partners: partners.data,
    standings: standings.data,
    videos: videos.data,
    socialLinks: socialLinks.data,
    socialPosts: socialPosts.data,
  };
}

export async function getSiteNavigation() {
  const res = await queryPortalTable<SiteNavItem>("site_navigation", DEFAULT_NAV);
  return res.data;
}

export async function getSocialLinksPublic() {
  const res = await queryPortalTable<SocialLink>("social_links", DEFAULT_SOCIAL_LINKS);
  return res.data;
}

export async function getPartnersPublic() {
  const res = await queryPortalTable<PartnerItem>("partners", DEFAULT_PARTNERS);
  return res.data;
}

export async function getLegalPagesPublic(preview?: boolean) {
  const allowDrafts = await canPreviewDrafts(preview);
  const res = await queryPortalTable<LegalPage>("legal_pages", Object.values(DEFAULT_LEGAL), {
    allowDrafts,
  });
  return res.data;
}

export async function getMediaVideos(preview?: boolean) {
  const allowDrafts = await canPreviewDrafts(preview);
  return queryPortalTable<MediaVideo>("media_videos", DEFAULT_VIDEOS, { allowDrafts });
}

export async function getPublicParticipantsByTournament() {
  if (!isSupabaseConfigured()) {
    return new Map<string, Array<{ id: string; team_name: string; status: string }>>();
  }
  const sb = getServiceSupabase();
  // Explicitly select ONLY public team_name and status — NEVER phone, email, or guardian PII
  const { data, error } = await sb
    .from("registrations")
    .select("id, tournament_id, team_name, status")
    .in("status", ["approved", "pending"])
    .order("created_at", { ascending: true });
  const map = new Map<string, Array<{ id: string; team_name: string; status: string }>>();
  if (error || !data) return map;
  for (const row of data) {
    const tid = row.tournament_id as string;
    const arr = map.get(tid) ?? [];
    arr.push({
      id: row.id as string,
      team_name: row.team_name as string,
      status: row.status as string,
    });
    map.set(tid, arr);
  }
  return map;
}

export async function getLegalPage(slug: string, preview?: boolean): Promise<LegalPage | null> {
  const allowDrafts = await canPreviewDrafts(preview);
  if (!isSupabaseConfigured()) return DEFAULT_LEGAL[slug] ?? null;
  const sb = getServiceSupabase();
  let query = sb.from("legal_pages").select("*").eq("slug", slug);
  if (!allowDrafts) {
    query = query.eq("publish_status", "published").eq("is_visible", true);
  }
  const { data, error } = await query.maybeSingle();
  if (error) return DEFAULT_LEGAL[slug] ?? null;
  return (data as LegalPage | null) ?? null;
}

export async function getLatestMatchResultsData() {
  if (!isSupabaseConfigured()) {
    return { scores: [], needsSetup: true };
  }
  const sb = getServiceSupabase();
  const { data, error } = await sb
    .from("scores")
    .select(
      "id, tournament_id, match_id, team_id, placement, kills, placement_points, kill_points, total_points, team:teams(id, name, tag), match:matches(id, title, stage, map_name, starts_at)",
    )
    .order("total_points", { ascending: false });
  if (error) return { scores: [], needsSetup: false };
  return { scores: data ?? [], needsSetup: false };
}
