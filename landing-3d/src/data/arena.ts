export type EventStatus = "LIVE" | "UPCOMING";

export interface ArenaEvent {
  id: string;
  dateBadge: string;
  dayTime: string;
  title: string;
  city: string;
  venue: string;
  description: string;
  status: EventStatus;
  format: string;
  slots: string;
}

export interface GalleryItem {
  id: string;
  src: string;
  alt: string;
  title: string;
  caption: string;
  featured?: boolean;
}

export interface PillarItem {
  id: string;
  title: string;
  tagline: string;
  description: string;
  metric: string;
}

export const NAV_LINKS = [
  { label: "About", href: "#about" },
  { label: "Events", href: "#events" },
  { label: "Gallery", href: "#gallery" },
  { label: "Contact", href: "#contact" },
] as const;

export const ARENA_PILLARS: PillarItem[] = [
  {
    id: "compete",
    title: "Compete",
    tagline: "LAN brackets. Zero excuses.",
    description:
      "Broadcast-grade 240Hz tournament booths, sound-isolated stage pods, and verified refereeing built for high-stakes city qualifiers and Deccan championship finals.",
    metric: "144 Squad Capacity",
  },
  {
    id: "community",
    title: "Community",
    tagline: "Old City roots. All-India reach.",
    description:
      "Weekend watch parties, open community scrims, collegiate club nights, and coaching workshops bringing Hyderabad players, casters, and fans under one roof.",
    metric: "12K+ Local Members",
  },
  {
    id: "create",
    title: "Create",
    tagline: "Built for live broadcast.",
    description:
      "A dedicated multi-cam analyst desk, observer suite, and creator booths designed for shoutcasters, highlight editors, and live streaming productions.",
    metric: "4K 60fps Studio Feed",
  },
];

export const ARENA_EVENTS: ArenaEvent[] = [
  {
    id: "deccan-winter-scrims",
    dateBadge: "31 DEC 2026",
    dayTime: "THU · 19:00 IST",
    title: "Deccan Winter Showmatch",
    city: "Hyderabad",
    venue: "Main Stage · Banjara Broadcast Hall",
    description:
      "Eight invited Telangana rosters battle across five rotating maps in our year-end studio showcase with live crowd seating and dual-caster desk analysis.",
    status: "LIVE",
    format: "Squad Arena · Bo5",
    slots: "Live Broadcast",
  },
  {
    id: "hyderabad-city-qualifier",
    dateBadge: "31 JAN 2027",
    dayTime: "SUN · 07:00 IST",
    title: "City Qualifier, Hyderabad, 31 Jan 2027",
    city: "Hyderabad",
    venue: "Charminar Arena Main Floor",
    description:
      "Our flagship offline qualifier returns to Hyderabad. Check in with your squad at 07:00 IST; top teams advance through heat lobbies into the three-match City Finals.",
    status: "UPCOMING",
    format: "Offline Qualifier · 144 Teams",
    slots: "Registration Open",
  },
  {
    id: "old-city-duos-cup",
    dateBadge: "14 FEB 2027",
    dayTime: "SUN · 14:00 IST",
    title: "Old City Duos Clash",
    city: "Hyderabad",
    venue: "LAN Wing B · Charminar Arena",
    description:
      "Fast-paced two-player elimination series with rapid map drafts, instant replay pods, and community trophy honors inside our heritage-lit gaming lounge.",
    status: "UPCOMING",
    format: "Duos Knockout · 64 Pairs",
    slots: "Slots Filling",
  },
  {
    id: "telangana-collegiate-open",
    dateBadge: "28 FEB 2027",
    dayTime: "SUN · 11:00 IST",
    title: "Telangana Collegiate Open",
    city: "Hyderabad",
    venue: "Charminar Arena + Partner Campuses",
    description:
      "Inter-college 5v5 tactical showdown pitting university clubs from Hyderabad, Warangal, and Secunderabad for stage seeding and broadcast production grants.",
    status: "UPCOMING",
    format: "5v5 Tactical · Double Elim",
    slots: "Campus Invites",
  },
  {
    id: "charminar-spring-finals",
    dateBadge: "21 MAR 2027",
    dayTime: "SUN · 16:30 IST",
    title: "Charminar Spring Finals",
    city: "Hyderabad",
    venue: "Grand Amphitheatre · Main Stage",
    description:
      "The season culmination uniting qualified squads under full arena lighting, live percussion walkouts, and a championship trophy presentation beneath the gold crest.",
    status: "UPCOMING",
    format: "LAN Grand Finals · Bo6",
    slots: "Spectator Passes",
  },
  {
    id: "creators-invitational",
    dateBadge: "04 APR 2027",
    dayTime: "SUN · 18:00 IST",
    title: "Deccan Creators Invitational",
    city: "Hyderabad",
    venue: "Broadcast Desk & Creator Pods",
    description:
      "South Indian streamers, casters, and community captains squad up with audience wildcards for an electric charity exhibition broadcast.",
    status: "UPCOMING",
    format: "Mixed Squad Exhibition",
    slots: "Wildcard Draw",
  },
];

export const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: "dusk-charminar",
    src: "/images/hero-charminar-dusk.webp",
    alt: "Charminar monument in Hyderabad illuminated at dusk with deep maroon sky, sunset orange horizon, and electric purple haze",
    title: "Heritage at Dusk",
    caption: "The iconic four-minaret silhouette bathed in twilight amber and violet light.",
    featured: true,
  },
  {
    id: "arena-stage",
    src: "/images/gallery-arena-stage.webp",
    alt: "Indoor esports arena stage featuring Deccan arch motifs, opposing competitor booths, diagonal orange and purple light beams, and silhouetted crowd",
    title: "Main Stage Walkout",
    caption: "Dual sound-isolated team booths beneath diagonal gold, orange, and purple stage beams.",
  },
  {
    id: "squad-keyart",
    src: "/images/gallery-squad-art.webp",
    alt: "Original stylized illustration of three fictional South Asian esports competitors standing back-to-back in charcoal and gold jerseys under orange and purple rim lights",
    title: "City Challengers",
    caption: "Original Charminar Arena key art celebrating Hyderabad's competitive squad spirit.",
  },
  {
    id: "caster-desk",
    src: "/images/gallery-broadcast-desk.webp",
    alt: "Close-up of an unbranded dark obsidian esports broadcast caster desk with microphones, studio headphones, and amber and purple LED edge lighting",
    title: "Broadcast Desk",
    caption: "Multi-cam shoutcasting and live analyst desk tuned for tournament weekends.",
  },
  {
    id: "lan-stations",
    src: "/images/gallery-lan-stations.webp",
    alt: "Row of matte-black competitive gaming PC stations with warm orange and purple desk lighting and brass Deccan lattice wall panels",
    title: "240Hz LAN Wing",
    caption: "Low-latency practice booths framed by brass lattice acoustic paneling.",
  },
  {
    id: "championship-trophy",
    src: "/images/gallery-trophy.webp",
    alt: "Sculpted golden championship trophy inspired by Deccan dome and four slender spires resting on a dark obsidian pedestal",
    title: "The Deccan Crest Trophy",
    caption: "Cast in gold finish and raised only on championship Sunday in Hyderabad.",
  },
];

export const ARENA_SPECS = [
  { label: "Tournament Floor", value: "144 Squad Bays" },
  { label: "Stage Displays", value: "240Hz LAN Rig" },
  { label: "Broadcast Output", value: "4K 60fps Live" },
  { label: "Location", value: "Hyderabad, TS" },
] as const;
