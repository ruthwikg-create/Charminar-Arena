import { isSafeExternalUrl } from "@/lib/utils";

export interface RoadmapStageConfig {
  title: string;
  date: string;
  img: string;
  description?: string;
  accent?: string;
}

export interface GameTileConfig {
  img: string;
  alt: string;
  href: string;
}

export interface SiteBranding {
  siteName: string;
  logoUrl: string;
  logoAlt: string;
  logoHeight: number;
  headerWatchLabel: string;
  headerWatchHref: string;
  headerRegisterLabel: string;
  headerRegisterHref: string;
  heroImageUrl: string;
  heroLine1: string;
  heroLine2: string;
  heroEyebrowPrefix: string;
  heroEyebrowAccent: string;
  heroSubcopy: string;
  heroPrimaryLabel: string;
  heroPrimaryHref: string;
  heroSecondaryLabel: string;
  heroSecondaryHref: string;
  featuredCard1Emblem: string;
  featuredCard1Tag: string;
  featuredCard1Sub: string;
  featuredCard1LiveText: string;
  featuredCard1Btn: string;
  featuredCard2Emblem: string;
  featuredCard2Tag: string;
  featuredCard2Sub: string;
  featuredCard2Btn: string;
  roadmapStages: RoadmapStageConfig[];
  gameTiles: GameTileConfig[];
  rankShields: string[];
  resultsEmptyText: string;
  standingsEmptyText: string;
  mediaEmptyText: string;
  newsEmptyText: string;
  cookieText: string;
  cookiePolicyLabel: string;
  cookieAcceptLabel: string;
  cookieNecessaryLabel: string;
  cookieCustomiseLabel: string;
  footerCopyright: string;
}

export const SITE_BRANDING_PAGE_KEY = "site-branding";

export const DEFAULT_SITE_BRANDING: SiteBranding = {
  siteName: "Charminar Arena",
  logoUrl: "/img/charminar-red.png",
  logoAlt: "Charminar Arena",
  logoHeight: 42,
  headerWatchLabel: "Watch Live",
  headerWatchHref: "/schedule",
  headerRegisterLabel: "Register Now",
  headerRegisterHref: "/tournaments",
  heroImageUrl: "/img/hero.jpg",
  heroLine1: "Battle",
  heroLine2: "Beyond Limits",
  heroEyebrowPrefix: "Every match. Every moment.",
  heroEyebrowAccent: "Legendary.",
  heroSubcopy: "The ultimate showdown of champions. One arena. Infinite glory.",
  heroPrimaryLabel: "Register Now",
  heroPrimaryHref: "/tournaments",
  heroSecondaryLabel: "Watch Live",
  heroSecondaryHref: "/schedule",
  featuredCard1Emblem: "/img/emb1.png",
  featuredCard1Tag: "LIVE",
  featuredCard1Sub: "GRAND FINALS",
  featuredCard1LiveText: "LIVE NOW •",
  featuredCard1Btn: "Watch Live",
  featuredCard2Emblem: "/img/emb2.png",
  featuredCard2Tag: "UPCOMING",
  featuredCard2Sub: "STARTS IN",
  featuredCard2Btn: "View Details",
  roadmapStages: [
    {
      title: "REGISTRATION",
      date: "",
      img: "/img/roadmap-01.png",
      description: "Team entry and registration.",
      accent: "#ef4444",
    },
    {
      title: "IN-GAME QUALIFIERS",
      date: "",
      img: "/img/roadmap-02.png",
      description: "Open competition to qualify.",
      accent: "#f59e0b",
    },
    {
      title: "THE GRIND",
      date: "",
      img: "/img/roadmap-03.png",
      description: "Invited-team competition.",
      accent: "#facc15",
    },
    {
      title: "ROUND 1 – ROUND 4",
      date: "",
      img: "/img/roadmap-04.png",
      description: "Progressive qualification rounds.",
      accent: "#d4d4d8",
    },
    {
      title: "QUARTER FINALS",
      date: "",
      img: "/img/roadmap-05.png",
      description: "Top teams compete for advancement.",
      accent: "#60a5fa",
    },
    {
      title: "WILDCARD",
      date: "",
      img: "/img/roadmap-06.png",
      description: "Additional qualification opportunity.",
      accent: "#a855f7",
    },
    {
      title: "SURVIVAL STAGE",
      date: "",
      img: "/img/roadmap-07.png",
      description: "Teams fight for remaining final spots.",
      accent: "#4ade80",
    },
    {
      title: "SEMI FINALS",
      date: "",
      img: "/img/roadmap-08.png",
      description: "Final qualification competition.",
      accent: "#93c5fd",
    },
    {
      title: "GRAND FINALS",
      date: "",
      img: "/img/roadmap-09.png",
      description: "The final championship matches.",
      accent: "#fbbf24",
    },
    {
      title: "CHAMPION",
      date: "",
      img: "/img/roadmap-10.png",
      description: "Tournament winner crowned.",
      accent: "#f59e0b",
    },
  ],
  gameTiles: [
    { img: "", alt: "BGMI", href: "/tournaments?game=bgmi" },
    { img: "", alt: "Free Fire MAX", href: "/tournaments?game=free-fire-max" },
    { img: "", alt: "Farlight 84", href: "/tournaments?game=farlight-84" },
    { img: "", alt: "Call of Duty Mobile", href: "/tournaments?game=cod-mobile" },
  ],
  rankShields: [
    "/img/t1.png",
    "/img/t2.png",
    "/img/t3.png",
    "/img/t4.png",
    "/img/t5.png",
  ],
  resultsEmptyText: "Select a tournament, stage and match to see results.",
  standingsEmptyText: "No standings published yet.",
  mediaEmptyText: "No videos found.",
  newsEmptyText: "No news yet.",
  cookieText:
    "We use necessary storage to run the site. Optional categories are off unless you allow them. See the",
  cookiePolicyLabel: "Cookie Policy",
  cookieAcceptLabel: "Accept All",
  cookieNecessaryLabel: "Necessary Only",
  cookieCustomiseLabel: "Customise",
  footerCopyright: "© {year} Charminar Arena. All rights reserved.",
};

function safeStr(val: unknown, fallback: string, maxLen = 400): string {
  if (typeof val !== "string") return fallback;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed.slice(0, maxLen) : fallback;
}

function safeOptionalStr(val: unknown, fallback: string, maxLen = 120): string {
  if (typeof val !== "string") return fallback;
  return val.trim().slice(0, maxLen);
}

function safeImg(val: unknown, fallback: string): string {
  if (typeof val !== "string") return fallback;
  const trimmed = val.trim();
  if (!trimmed || trimmed.startsWith("/art/") || !isSafeExternalUrl(trimmed)) {
    return fallback;
  }
  return trimmed;
}

function safeHref(val: unknown, fallback: string): string {
  if (typeof val !== "string") return fallback;
  const trimmed = val.trim();
  if (!trimmed || !isSafeExternalUrl(trimmed)) return fallback;
  return trimmed;
}

export function mergeSiteBranding(raw: unknown): SiteBranding {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_SITE_BRANDING,
      roadmapStages: DEFAULT_SITE_BRANDING.roadmapStages.map((s) => ({ ...s })),
      gameTiles: DEFAULT_SITE_BRANDING.gameTiles.map((g) => ({ ...g })),
      rankShields: [...DEFAULT_SITE_BRANDING.rankShields],
    };
  }

  const r = raw as Record<string, unknown>;
  const rawHeight = Number(r.logoHeight);
  const logoHeight =
    Number.isFinite(rawHeight) && rawHeight >= 24 && rawHeight <= 64
      ? Math.round(rawHeight)
      : DEFAULT_SITE_BRANDING.logoHeight;

  const rawStages = Array.isArray(r.roadmapStages) ? r.roadmapStages : [];
  const roadmapStages = DEFAULT_SITE_BRANDING.roadmapStages.map((def, i) => {
    const item = rawStages[i] as Record<string, unknown> | undefined;
    return {
      title: safeStr(item?.title, def.title, 40),
      date: safeOptionalStr(item?.date, def.date, 40),
      img: safeImg(item?.img, def.img),
      description: safeOptionalStr(item?.description, def.description ?? "", 100),
      accent:
        typeof item?.accent === "string" && /^#[0-9a-f]{6}$/i.test(item.accent.trim())
          ? item.accent.trim()
          : def.accent,
    };
  });

  const rawTiles = Array.isArray(r.gameTiles) ? r.gameTiles : [];
  const gameTiles = DEFAULT_SITE_BRANDING.gameTiles.map((def, i) => {
    const item = rawTiles[i] as Record<string, unknown> | undefined;
    return {
      img: safeImg(item?.img, def.img),
      alt: safeStr(item?.alt, def.alt, 60),
      href: safeHref(item?.href, def.href),
    };
  });

  const rawShields = Array.isArray(r.rankShields) ? r.rankShields : [];
  const rankShields = DEFAULT_SITE_BRANDING.rankShields.map((def, i) =>
    safeImg(rawShields[i], def),
  );

  const rawLogo = safeImg(r.logoUrl, DEFAULT_SITE_BRANDING.logoUrl);
  const logoUrl =
    rawLogo === "/img/charminar-gold.png" || rawLogo === "/img/logo.png"
      ? DEFAULT_SITE_BRANDING.logoUrl
      : rawLogo;

  return {
    siteName: safeStr(r.siteName, DEFAULT_SITE_BRANDING.siteName, 80),
    logoUrl,
    logoAlt: safeStr(r.logoAlt, DEFAULT_SITE_BRANDING.logoAlt, 80),
    logoHeight,
    headerWatchLabel: safeStr(r.headerWatchLabel, DEFAULT_SITE_BRANDING.headerWatchLabel, 40),
    headerWatchHref: safeHref(r.headerWatchHref, DEFAULT_SITE_BRANDING.headerWatchHref),
    headerRegisterLabel: safeStr(
      r.headerRegisterLabel,
      DEFAULT_SITE_BRANDING.headerRegisterLabel,
      40,
    ),
    headerRegisterHref: safeHref(
      r.headerRegisterHref,
      DEFAULT_SITE_BRANDING.headerRegisterHref,
    ),
    heroImageUrl: safeImg(r.heroImageUrl, DEFAULT_SITE_BRANDING.heroImageUrl),
    heroLine1: safeStr(r.heroLine1, DEFAULT_SITE_BRANDING.heroLine1, 60),
    heroLine2: safeStr(r.heroLine2, DEFAULT_SITE_BRANDING.heroLine2, 60),
    heroEyebrowPrefix: safeStr(
      r.heroEyebrowPrefix,
      DEFAULT_SITE_BRANDING.heroEyebrowPrefix,
      100,
    ),
    heroEyebrowAccent: safeStr(
      r.heroEyebrowAccent,
      DEFAULT_SITE_BRANDING.heroEyebrowAccent,
      40,
    ),
    heroSubcopy: safeStr(r.heroSubcopy, DEFAULT_SITE_BRANDING.heroSubcopy, 240),
    heroPrimaryLabel: safeStr(r.heroPrimaryLabel, DEFAULT_SITE_BRANDING.heroPrimaryLabel, 40),
    heroPrimaryHref: safeHref(r.heroPrimaryHref, DEFAULT_SITE_BRANDING.heroPrimaryHref),
    heroSecondaryLabel: safeStr(
      r.heroSecondaryLabel,
      DEFAULT_SITE_BRANDING.heroSecondaryLabel,
      40,
    ),
    heroSecondaryHref: safeHref(
      r.heroSecondaryHref,
      DEFAULT_SITE_BRANDING.heroSecondaryHref,
    ),
    featuredCard1Emblem: safeImg(
      r.featuredCard1Emblem,
      DEFAULT_SITE_BRANDING.featuredCard1Emblem,
    ),
    featuredCard1Tag: safeStr(r.featuredCard1Tag, DEFAULT_SITE_BRANDING.featuredCard1Tag, 24),
    featuredCard1Sub: safeStr(r.featuredCard1Sub, DEFAULT_SITE_BRANDING.featuredCard1Sub, 40),
    featuredCard1LiveText: safeStr(
      r.featuredCard1LiveText,
      DEFAULT_SITE_BRANDING.featuredCard1LiveText,
      40,
    ),
    featuredCard1Btn: safeStr(r.featuredCard1Btn, DEFAULT_SITE_BRANDING.featuredCard1Btn, 32),
    featuredCard2Emblem: safeImg(
      r.featuredCard2Emblem,
      DEFAULT_SITE_BRANDING.featuredCard2Emblem,
    ),
    featuredCard2Tag: safeStr(r.featuredCard2Tag, DEFAULT_SITE_BRANDING.featuredCard2Tag, 24),
    featuredCard2Sub: safeStr(r.featuredCard2Sub, DEFAULT_SITE_BRANDING.featuredCard2Sub, 40),
    featuredCard2Btn: safeStr(r.featuredCard2Btn, DEFAULT_SITE_BRANDING.featuredCard2Btn, 32),
    roadmapStages,
    gameTiles,
    rankShields,
    resultsEmptyText: safeStr(r.resultsEmptyText, DEFAULT_SITE_BRANDING.resultsEmptyText, 180),
    standingsEmptyText: safeStr(
      r.standingsEmptyText,
      DEFAULT_SITE_BRANDING.standingsEmptyText,
      180,
    ),
    mediaEmptyText: safeStr(r.mediaEmptyText, DEFAULT_SITE_BRANDING.mediaEmptyText, 180),
    newsEmptyText: safeStr(r.newsEmptyText, DEFAULT_SITE_BRANDING.newsEmptyText, 180),
    cookieText: safeStr(r.cookieText, DEFAULT_SITE_BRANDING.cookieText, 280),
    cookiePolicyLabel: safeStr(
      r.cookiePolicyLabel,
      DEFAULT_SITE_BRANDING.cookiePolicyLabel,
      40,
    ),
    cookieAcceptLabel: safeStr(
      r.cookieAcceptLabel,
      DEFAULT_SITE_BRANDING.cookieAcceptLabel,
      40,
    ),
    cookieNecessaryLabel: safeStr(
      r.cookieNecessaryLabel,
      DEFAULT_SITE_BRANDING.cookieNecessaryLabel,
      40,
    ),
    cookieCustomiseLabel: safeStr(
      r.cookieCustomiseLabel,
      DEFAULT_SITE_BRANDING.cookieCustomiseLabel,
      40,
    ),
    footerCopyright: safeStr(r.footerCopyright, DEFAULT_SITE_BRANDING.footerCopyright, 160),
  };
}
