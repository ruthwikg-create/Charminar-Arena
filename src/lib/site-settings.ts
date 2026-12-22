import { isSupabaseConfigured } from "@/lib/env";
import { getServiceSupabase } from "@/lib/supabase";

export type SiteFeatureKey =
  | "media"
  | "tournaments"
  | "leaderboards"
  | "brackets"
  | "schedule"
  | "teams"
  | "players"
  | "news"
  | "gallery"
  | "contact"
  | "registration"
  | "hero_slider"
  | "countdown"
  | "partners"
  | "standings"
  | "results"
  | "seasons"
  | "games"
  | "social"
  | "how_to_join"
  | "legal_tabs"
  | "arena_3d"
  | "audio_controls";

export type SiteFeatures = Record<SiteFeatureKey, boolean>;

export interface SiteFeatureMeta {
  key: SiteFeatureKey;
  label: string;
  group: "Pages & Navigation" | "Home Sections" | "Global Controls";
  description: string;
}

export const SITE_FEATURE_CATALOG: SiteFeatureMeta[] = [
  // Pages & Navigation
  {
    key: "media",
    label: "Media & Videos",
    group: "Pages & Navigation",
    description: "Shows or hides /media, header & footer Media links, home video grid, and VOD buttons on Schedule.",
  },
  {
    key: "tournaments",
    label: "Tournaments",
    group: "Pages & Navigation",
    description: "Shows or hides /tournaments, header & footer links, and the hero tournament strip.",
  },
  {
    key: "registration",
    label: "Player Registration",
    group: "Pages & Navigation",
    description: "Turns team/solo registration buttons and /register/[slug] on or off.",
  },
  {
    key: "leaderboards",
    label: "Leaderboards & Stats",
    group: "Pages & Navigation",
    description: "Shows or hides /leaderboards and its header/footer links.",
  },
  {
    key: "brackets",
    label: "Brackets",
    group: "Pages & Navigation",
    description: "Shows or hides /brackets and its header/footer links.",
  },
  {
    key: "schedule",
    label: "Match Schedule",
    group: "Pages & Navigation",
    description: "Shows or hides /schedule and its navigation links.",
  },
  {
    key: "teams",
    label: "Teams Directory & Mega-Menu",
    group: "Pages & Navigation",
    description: "Shows or hides /teams, team profile pages, and the header Teams dropdown.",
  },
  {
    key: "players",
    label: "Players Directory",
    group: "Pages & Navigation",
    description: "Shows or hides /players and public player profile links.",
  },
  {
    key: "news",
    label: "News & Updates",
    group: "Pages & Navigation",
    description: "Shows or hides /news, articles, and the home Latest News section.",
  },
  {
    key: "gallery",
    label: "Gallery Archive",
    group: "Pages & Navigation",
    description: "Shows or hides /gallery and the home Gallery section.",
  },
  {
    key: "contact",
    label: "Contact Desk",
    group: "Pages & Navigation",
    description: "Shows or hides /contact, its footer link, and the home Contact CTA.",
  },

  // Home Sections
  {
    key: "hero_slider",
    label: "Hero Announcement Slider",
    group: "Home Sections",
    description: "Displays or hides the top announcement slider on the Home page.",
  },
  {
    key: "countdown",
    label: "Next Match Countdown",
    group: "Home Sections",
    description: "Displays or hides the countdown bar beneath the hero.",
  },
  {
    key: "partners",
    label: "Partner Teams & Sponsors Strip",
    group: "Home Sections",
    description: "Displays or hides the Partner Teams & Sponsors section on Home.",
  },
  {
    key: "standings",
    label: "Points Standings Band",
    group: "Home Sections",
    description: "Displays or hides the Points Standings tabs on Home.",
  },
  {
    key: "results",
    label: "Latest Match Results Band",
    group: "Home Sections",
    description: "Displays or hides expandable Latest Match Results on Home.",
  },
  {
    key: "seasons",
    label: "Tournament Roadmap / Stages",
    group: "Home Sections",
    description: "Displays or hides the Qualifiers / Semifinals / Finals roadmap band on Home.",
  },
  {
    key: "games",
    label: "Competitive Titles Grid",
    group: "Home Sections",
    description: "Displays or hides the four-game tiles section on Home.",
  },
  {
    key: "social",
    label: "Social Links & Feed",
    group: "Home Sections",
    description: "Displays or hides social links/posts on Home, Footer, and Contact.",
  },
  {
    key: "how_to_join",
    label: "How To Join Steps",
    group: "Home Sections",
    description: "Displays or hides the 4-step How To Join section on Home.",
  },

  // Global Controls
  {
    key: "arena_3d",
    label: "Interactive 3D Arena",
    group: "Global Controls",
    description: "Shows or hides the 3D button in the header, mobile menu, and hero overlay trigger.",
  },
  {
    key: "audio_controls",
    label: "Music & SFX Toggles",
    group: "Global Controls",
    description: "Shows or hides the ambient music and interface SFX buttons in the header.",
  },
  {
    key: "legal_tabs",
    label: "Terms, Cookies & Custom Legal Links",
    group: "Global Controls",
    description: "Shows or hides extra legal links/tabs (/terms, /cookies, /legal/*). Privacy remains reachable for compliance.",
  },
];

export const DEFAULT_SITE_FEATURES: SiteFeatures = {
  media: true,
  tournaments: true,
  leaderboards: true,
  brackets: true,
  schedule: true,
  teams: true,
  players: true,
  news: true,
  gallery: true,
  contact: true,
  registration: true,
  hero_slider: true,
  countdown: true,
  partners: true,
  standings: true,
  results: true,
  seasons: true,
  games: true,
  social: true,
  how_to_join: true,
  legal_tabs: true,
  arena_3d: true,
  audio_controls: true,
};

export interface SiteSettings {
  features: SiteFeatures;
  updatedAt: string | null;
}

/**
 * Loads site-wide feature toggles permanently stored in `page_content` (`page_key = "site_settings"`).
 * Zero new DB migrations required — works immediately with `0001_init.sql`!
 */
export async function getSiteSettings(): Promise<SiteSettings> {
  if (!isSupabaseConfigured()) {
    return { features: { ...DEFAULT_SITE_FEATURES }, updatedAt: null };
  }
  try {
    const sb = getServiceSupabase();
    const { data, error } = await sb
      .from("page_content")
      .select("body, updated_at")
      .eq("page_key", "site_settings")
      .maybeSingle();
    if (error || !data) {
      return { features: { ...DEFAULT_SITE_FEATURES }, updatedAt: null };
    }
    const rawBody = (data.body ?? {}) as { features?: Partial<Record<SiteFeatureKey, unknown>> };
    const merged: SiteFeatures = { ...DEFAULT_SITE_FEATURES };
    if (rawBody.features && typeof rawBody.features === "object") {
      for (const meta of SITE_FEATURE_CATALOG) {
        if (typeof rawBody.features[meta.key] === "boolean") {
          merged[meta.key] = rawBody.features[meta.key] as boolean;
        }
      }
    }
    return { features: merged, updatedAt: (data.updated_at as string | null) ?? null };
  } catch {
    return { features: { ...DEFAULT_SITE_FEATURES }, updatedAt: null };
  }
}

export function isHrefEnabled(href: string, features: SiteFeatures): boolean {
  const path = href.split("?")[0]?.split("#")[0] ?? "";
  if (path === "/media" || path.startsWith("/media/")) return features.media;
  if (path === "/tournaments" || path.startsWith("/tournaments/")) return features.tournaments;
  if (path.startsWith("/register/")) return features.registration && features.tournaments;
  if (path === "/leaderboards" || path.startsWith("/leaderboards/")) return features.leaderboards;
  if (path === "/brackets" || path.startsWith("/brackets/")) return features.brackets;
  if (path === "/schedule" || path.startsWith("/schedule/")) return features.schedule;
  if (path === "/teams" || path.startsWith("/teams/")) return features.teams;
  if (path === "/players" || path.startsWith("/players/")) return features.players;
  if (path === "/news" || path.startsWith("/news/")) return features.news;
  if (path === "/gallery" || path.startsWith("/gallery/")) return features.gallery;
  if (path === "/contact" || path.startsWith("/contact/")) return features.contact;
  if (path === "/terms" || path === "/cookies" || path.startsWith("/legal/")) {
    return features.legal_tabs;
  }
  return true;
}

export function isHomeSectionEnabled(sectionKey: string, features: SiteFeatures): boolean {
  switch (sectionKey) {
    case "hero":
      return features.hero_slider;
    case "countdown":
      return features.countdown;
    case "partners":
      return features.partners;
    case "standings":
      return features.standings;
    case "results":
      return features.results;
    case "series":
      return features.seasons;
    case "games":
      return features.games;
    case "media":
      return features.media;
    case "news":
      return features.news;
    case "social":
      return features.social;
    case "gallery":
      return features.gallery;
    case "how_to_join":
      return features.how_to_join;
    case "contact":
      return features.contact;
    default:
      return true;
  }
}
