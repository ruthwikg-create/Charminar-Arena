export type TournamentStatus = "REG OPEN" | "INVITATIONAL" | "UPCOMING";

export interface TournamentItem {
  id: string;
  title: string;
  shortTitle: string;
  date: string;
  dayTime: string;
  mode: string;
  format: string;
  reward: string;
  filled: number;
  capacity: number;
  status: TournamentStatus;
  summary: string;
  featured?: boolean;
}

export interface StandingRow {
  rank: number;
  tag: string;
  team: string;
  city: string;
  matches: number;
  wins: number;
  elims: number;
  placementPts: number;
  totalPts: number;
}

export interface BracketMatch {
  id: string;
  round: string;
  time: string;
  teamA: string;
  seedA: string;
  scoreA: string;
  teamB: string;
  seedB: string;
  scoreB: string;
  winner?: "A" | "B";
  status: "FINAL" | "TONIGHT" | "TBD";
}

export interface PlayerSlot {
  role: string;
  ign: string;
  uid?: string;
}

export interface TeamRoster {
  seed: string;
  tag: string;
  name: string;
  city: string;
  captain: string;
  record: string;
  division: string;
  logoUrl?: string;
  roster: PlayerSlot[];
}

export interface HonestyPillar {
  title: string;
  status: string;
  detail: string;
}

export interface FormatStage {
  step: string;
  title: string;
  metric: string;
  detail: string;
}

export interface MatchDaySlot {
  time: string;
  title: string;
  zone: string;
  note: string;
}

export interface ScoringRow {
  rank: string;
  points: string;
  note: string;
}

export interface FaqItem {
  q: string;
  a: string;
}

export const TICKER_ITEMS = [
  "ONLINE QUALIFIER · 31 JAN 2027 · HYDERABAD",
  "PLAY FROM HOME — NO SEPARATE ARENA",
  "NO LIVE BROADCAST — LEADERBOARD & SCREENSHOTS",
  "NO CASH PRIZE POOL — FREE COMMUNITY GLORY",
  "NO DIGILOCKER OR GOVT ID REQUIRED",
  "CUSTOM ROOM CODES SENT ON DISCORD",
] as const;

export const TOURNAMENTS: TournamentItem[] = [
  {
    id: "city-qualifier-hyd-2027",
    title: "Online City Qualifier, Hyderabad",
    shortTitle: "Online Qualifier",
    date: "31 JAN 2027",
    dayTime: "SUN · 13:00 IST CHECK-IN",
    mode: "Online · Play From Home",
    format: "Squads · 4v4 Custom Rooms",
    reward: "Bragging Rights & #1 Seed",
    filled: 118,
    capacity: 144,
    status: "REG OPEN",
    summary:
      "Join from your own home setup using custom room codes posted in Discord. No physical arena, no live broadcast, no cash prize pool, and no DigiLocker or ID upload.",
    featured: true,
  },
  {
    id: "deccan-winter-scrims",
    title: "Deccan Winter Scrims",
    shortTitle: "Winter Scrims",
    date: "31 DEC 2026",
    dayTime: "THU · 19:00 IST",
    mode: "Online Custom Lobby",
    format: "8 Invited Squads · Bo5",
    reward: "Preseason Seeding",
    filled: 8,
    capacity: 8,
    status: "INVITATIONAL",
    summary:
      "Friendly online scrims deciding January seeding order. Results uploaded via end-match screenshots only.",
  },
  {
    id: "old-city-duos-night",
    title: "Old City Duos Night",
    shortTitle: "Duos Night",
    date: "14 FEB 2027",
    dayTime: "SUN · 14:00 IST",
    mode: "Online · Play From Home",
    format: "Duos Custom Rooms · Bo3",
    reward: "Community Rank Points",
    filled: 46,
    capacity: 64,
    status: "REG OPEN",
    summary:
      "Casual weekend two-player rooms run straight from home. No entry fee, no stream, and zero paperwork.",
  },
  {
    id: "telangana-college-scrims",
    title: "Telangana College Scrims",
    shortTitle: "College Scrims",
    date: "28 FEB 2027",
    dayTime: "SUN · 15:00 IST",
    mode: "Online · Play From Home",
    format: "College Squads · Double Elim",
    reward: "City Leaderboard Badge",
    filled: 29,
    capacity: 64,
    status: "UPCOMING",
    summary:
      "Open inter-college online bracket played across Hyderabad, Warangal, and Karimnagar from dorms or homes.",
  },
];

export const FORMAT_STAGES: FormatStage[] = [
  {
    step: "01",
    title: "Discord Check-In",
    metric: "Room Codes at 13:30 IST",
    detail:
      "Confirm your 4 player IGNs inside Discord before lobby lock. Custom room ID and password drop directly in your heat channel — no venue check-in, no ID cards.",
  },
  {
    step: "02",
    title: "Online Heat Lobbies",
    metric: "12 Lobbies × 12 Squads",
    detail:
      "Play from your own home device and internet. At match end, each captain drops a clear result screenshot into the proof channel for scoring verification.",
  },
  {
    step: "03",
    title: "Finals & Leaderboard",
    metric: "3 Matches · No Stream",
    detail:
      "Lobby winners play three final custom rooms. No broadcast production and no cash prizes — final standings update straight on this website.",
  },
];

export const MATCH_DAY_SCHEDULE: MatchDaySlot[] = [
  { time: "13:00 IST", title: "Discord Captain Check-In", zone: "Online", note: "Just IGN + UID — no DigiLocker or govt ID" },
  { time: "13:30 IST", title: "Heat Groups & Room Codes", zone: "Discord", note: "Lobby seed codes generated via WebAssembly kernel" },
  { time: "14:00 IST", title: "Stage 1 · Heat Lobbies (A–L)", zone: "From Home", note: "12 custom rooms played simultaneously" },
  { time: "16:30 IST", title: "Screenshot Proof Verification", zone: "Admins", note: "Community admins tally placement + eliminations" },
  { time: "18:30 IST", title: "Final Custom Rooms · Maps 1–3", zone: "From Home", note: "No live broadcast — pure competitive lobbies" },
  { time: "20:00 IST", title: "Final Standings Published", zone: "Website", note: "City leaderboard & bragging-rights seeds locked" },
];

export const HONESTY_PILLARS: HonestyPillar[] = [
  {
    title: "No Separate Arena",
    status: "PLAY FROM HOME",
    detail:
      "We do not rent or operate a separate physical LAN venue. Every squad competes online from their own home setup, PC, or mobile device.",
  },
  {
    title: "No Live Broadcast",
    status: "SCORES ONLY",
    detail:
      "We do not run Twitch/YouTube streams, caster desks, or replay broadcasts. Matches happen inside private custom rooms and scores are posted from screenshots.",
  },
  {
    title: "No Cash Prize Pool",
    status: "ZERO PRIZE MONEY",
    detail:
      "There is zero prize pool and zero entry fee. Players join strictly for fun, fair scrims, city leaderboard rank, and bragging rights.",
  },
  {
    title: "No DigiLocker or Govt ID",
    status: "ZERO PAPERWORK",
    detail:
      "We never ask for Aadhaar, PAN, DigiLocker, or government photo IDs. A Discord handle and in-game UID are all you need to play.",
  },
];

export const STANDINGS_OVERALL: StandingRow[] = [
  { rank: 1, tag: "HYD", team: "Charminar Reign", city: "Hyderabad", matches: 12, wins: 4, elims: 94, placementPts: 68, totalPts: 162 },
  { rank: 2, tag: "DEC", team: "Deccan Eagles", city: "Secunderabad", matches: 12, wins: 3, elims: 88, placementPts: 61, totalPts: 149 },
  { rank: 3, tag: "GLC", team: "Golconda Rush", city: "Hyderabad", matches: 12, wins: 3, elims: 82, placementPts: 57, totalPts: 139 },
  { rank: 4, tag: "OC5", team: "Old City Five", city: "Hyderabad", matches: 12, wins: 2, elims: 76, placementPts: 51, totalPts: 127 },
  { rank: 5, tag: "WGL", team: "Warangal Pulse", city: "Warangal", matches: 12, wins: 2, elims: 71, placementPts: 48, totalPts: 119 },
  { rank: 6, tag: "NIZ", team: "Nizam Vanguard", city: "Hyderabad", matches: 12, wins: 1, elims: 66, placementPts: 44, totalPts: 110 },
  { rank: 7, tag: "VZG", team: "Coastal Five", city: "Visakhapatnam", matches: 12, wins: 1, elims: 59, placementPts: 41, totalPts: 100 },
  { rank: 8, tag: "KRM", team: "Karimnagar Core", city: "Karimnagar", matches: 12, wins: 0, elims: 54, placementPts: 35, totalPts: 89 },
];

export const STANDINGS_QUALIFIER: StandingRow[] = [
  { rank: 1, tag: "GLC", team: "Golconda Rush", city: "Hyderabad", matches: 6, wins: 3, elims: 51, placementPts: 36, totalPts: 87 },
  { rank: 2, tag: "HYD", team: "Charminar Reign", city: "Hyderabad", matches: 6, wins: 2, elims: 46, placementPts: 31, totalPts: 77 },
  { rank: 3, tag: "NIZ", team: "Nizam Vanguard", city: "Hyderabad", matches: 6, wins: 1, elims: 41, placementPts: 29, totalPts: 70 },
  { rank: 4, tag: "DEC", team: "Deccan Eagles", city: "Secunderabad", matches: 6, wins: 1, elims: 38, placementPts: 26, totalPts: 64 },
  { rank: 5, tag: "WGL", team: "Warangal Pulse", city: "Warangal", matches: 6, wins: 0, elims: 32, placementPts: 22, totalPts: 54 },
  { rank: 6, tag: "OC5", team: "Old City Five", city: "Hyderabad", matches: 6, wins: 0, elims: 29, placementPts: 20, totalPts: 49 },
];

export const STANDINGS_COLLEGIATE: StandingRow[] = [
  { rank: 1, tag: "IIH", team: "Gachibowli Hawks", city: "Hyderabad", matches: 5, wins: 2, elims: 39, placementPts: 28, totalPts: 67 },
  { rank: 2, tag: "OUX", team: "Osmania Strikers", city: "Hyderabad", matches: 5, wins: 2, elims: 34, placementPts: 25, totalPts: 59 },
  { rank: 3, tag: "NIT", team: "Kazipet Frontline", city: "Warangal", matches: 5, wins: 1, elims: 31, placementPts: 22, totalPts: 53 },
  { rank: 4, tag: "CBX", team: "Banjara Wolves", city: "Hyderabad", matches: 5, wins: 0, elims: 27, placementPts: 19, totalPts: 46 },
];

export const BRACKET_UPPER: {
  quarters: BracketMatch[];
  semis: BracketMatch[];
  final: BracketMatch;
} = {
  quarters: [
    { id: "qf1", round: "QF-1", time: "FINAL", teamA: "Charminar Reign", seedA: "#1", scoreA: "2", teamB: "Karimnagar Core", seedB: "#8", scoreB: "0", winner: "A", status: "FINAL" },
    { id: "qf2", round: "QF-2", time: "FINAL", teamA: "Old City Five", seedA: "#4", scoreA: "2", teamB: "Warangal Pulse", seedB: "#5", scoreB: "1", winner: "A", status: "FINAL" },
    { id: "qf3", round: "QF-3", time: "FINAL", teamA: "Deccan Eagles", seedA: "#2", scoreA: "2", teamB: "Coastal Five", seedB: "#7", scoreB: "0", winner: "A", status: "FINAL" },
    { id: "qf4", round: "QF-4", time: "19:00 IST", teamA: "Golconda Rush", seedA: "#3", scoreA: "—", teamB: "Nizam Vanguard", seedB: "#6", scoreB: "—", status: "TONIGHT" },
  ],
  semis: [
    { id: "sf1", round: "SF-1", time: "TBD", teamA: "Charminar Reign", seedA: "#1", scoreA: "—", teamB: "Old City Five", seedB: "#4", scoreB: "—", status: "TBD" },
    { id: "sf2", round: "SF-2", time: "TBD", teamA: "Deccan Eagles", seedA: "#2", scoreA: "—", teamB: "Winner QF-4", seedB: "TBD", scoreB: "—", status: "TBD" },
  ],
  final: {
    id: "gf",
    round: "ONLINE FINAL",
    time: "BO5 · NO STREAM",
    teamA: "Winner SF-1",
    seedA: "TBD",
    scoreA: "—",
    teamB: "Winner SF-2",
    seedB: "TBD",
    scoreB: "—",
    status: "TBD",
  },
};

export const SCORING_TABLE: ScoringRow[] = [
  { rank: "1st Place", points: "12 PTS", note: "Custom room win bonus" },
  { rank: "2nd Place", points: "9 PTS", note: "Runner-up placement" },
  { rank: "3rd Place", points: "8 PTS", note: "Third-place finish" },
  { rank: "4th – 8th", points: "7 – 3 PTS", note: "Linear drop per rank" },
  { rank: "9th – 10th", points: "2 – 1 PTS", note: "Late-game survival" },
  { rank: "Elimination", points: "1 PT EACH", note: "Verified from screenshot" },
];

export const FEATURED_TEAMS: TeamRoster[] = [
  {
    seed: "#01",
    tag: "HYD",
    name: "Charminar Reign",
    city: "Hyderabad",
    captain: "Sairam Reddy",
    record: "18W – 4L",
    division: "Seeded",
    roster: [
      { role: "IGL", ign: "SAIRAM" },
      { role: "Entry", ign: "TARIQ_X" },
      { role: "Support", ign: "VAMSI" },
      { role: "Flex", ign: "KESHAV" },
    ],
  },
  {
    seed: "#02",
    tag: "DEC",
    name: "Deccan Eagles",
    city: "Secunderabad",
    captain: "Siddharth Rao",
    record: "16W – 6L",
    division: "Seeded",
    roster: [
      { role: "IGL", ign: "SIDRAO" },
      { role: "Entry", ign: "ZUBAIR" },
      { role: "Support", ign: "HARSHA" },
      { role: "Flex", ign: "ANIRUDH" },
    ],
  },
  {
    seed: "#03",
    tag: "GLC",
    name: "Golconda Rush",
    city: "Hyderabad",
    captain: "Imran Siddiqui",
    record: "15W – 7L",
    division: "Seeded",
    roster: [
      { role: "IGL", ign: "IMRAN7" },
      { role: "Entry", ign: "ARJUN_V" },
      { role: "Support", ign: "NAVEEN" },
      { role: "Flex", ign: "REHAN" },
    ],
  },
  {
    seed: "#04",
    tag: "OC5",
    name: "Old City Five",
    city: "Hyderabad",
    captain: "Farhan Shaikh",
    record: "13W – 9L",
    division: "Qualifier",
    roster: [
      { role: "IGL", ign: "FARHAN" },
      { role: "Entry", ign: "BILAL" },
      { role: "Support", ign: "SANTOSH" },
      { role: "Flex", ign: "DEEP" },
    ],
  },
  {
    seed: "#05",
    tag: "WGL",
    name: "Warangal Pulse",
    city: "Warangal",
    captain: "Karthik Varma",
    record: "12W – 8L",
    division: "Qualifier",
    roster: [
      { role: "IGL", ign: "VARMA" },
      { role: "Entry", ign: "CHANDU" },
      { role: "Support", ign: "SRINIVAS" },
      { role: "Flex", ign: "MANOJ" },
    ],
  },
  {
    seed: "#06",
    tag: "NIZ",
    name: "Nizam Vanguard",
    city: "Hyderabad",
    captain: "Meghana Pillai",
    record: "11W – 9L",
    division: "Qualifier",
    roster: [
      { role: "IGL", ign: "MEGH" },
      { role: "Entry", ign: "SHASHANK" },
      { role: "Support", ign: "AISHWARYA" },
      { role: "Flex", ign: "ROHIT_K" },
    ],
  },
  {
    seed: "#07",
    tag: "VZG",
    name: "Coastal Five",
    city: "Visakhapatnam",
    captain: "Pranav Datta",
    record: "10W – 10L",
    division: "Open",
    roster: [
      { role: "IGL", ign: "DATTA" },
      { role: "Entry", ign: "VIKRAM" },
      { role: "Support", ign: "GOPAL" },
      { role: "Flex", ign: "ADITYA" },
    ],
  },
  {
    seed: "#08",
    tag: "KRM",
    name: "Karimnagar Core",
    city: "Karimnagar",
    captain: "Nikhil Goud",
    record: "9W – 11L",
    division: "Open",
    roster: [
      { role: "IGL", ign: "GOUD" },
      { role: "Entry", ign: "RAKESH" },
      { role: "Support", ign: "TEJA" },
      { role: "Flex", ign: "VENKAT" },
    ],
  },
];

export const VENUE_FACTS = [
  { value: "ONLINE", label: "Play From Home" },
  { value: "₹0", label: "Entry Fee / Prize" },
  { value: "NONE", label: "Broadcast / Stream" },
  { value: "NONE", label: "DigiLocker / ID" },
] as const;

export interface RegistrationEntry {
  id: string;
  createdAt: string;
  squadName: string;
  tag: string;
  discord: string;
  email: string;
  city: string;
  format: string;
  igns: string;
  status: "PENDING" | "APPROVED" | "WAITLIST";
}

export interface CampusEntry {
  id: string;
  createdAt: string;
  institution: string;
  coordinator: string;
  email: string;
  phone: string;
  expectedTeams: string;
  preferredDate: string;
  notes: string;
  status: "PENDING" | "REPLIED" | "SCHEDULED";
}

export type StandingsDivision = "overall" | "qualifier" | "collegiate";

export interface ArenaDataState {
  tournaments: TournamentItem[];
  standings: Record<StandingsDivision, StandingRow[]>;
  bracket: {
    quarters: BracketMatch[];
    semis: BracketMatch[];
    final: BracketMatch;
  };
  teams: TeamRoster[];
  registrations: RegistrationEntry[];
  campusRequests: CampusEntry[];
}

export const TOURNAMENT_FAQS: FaqItem[] = [
  {
    q: "Is there a separate physical arena or LAN venue?",
    a: "No. Charminar Arena is fully online — every squad plays from their own home setup, phone, or PC inside private custom rooms.",
  },
  {
    q: "Is there a cash prize pool or entry fee?",
    a: "No. There is zero cash prize pool and zero entry fee. Players compete purely for city leaderboard rank, practice, and bragging rights.",
  },
  {
    q: "Do you run live broadcasts or YouTube/Twitch streams?",
    a: "No. We do not broadcast matches live. Captains submit end-match screenshots in Discord and standings update directly on this website.",
  },
  {
    q: "Do I need DigiLocker, Aadhaar, or government ID?",
    a: "No. We never collect government IDs or DigiLocker documents. Just share your Discord handle, team tag, and player in-game UIDs.",
  },
  {
    q: "How do we join matches on 31 Jan 2027?",
    a: "Check in on Discord at 13:00 IST. Custom room codes and passwords are posted in your assigned heat channel at 13:30 IST before lobbies start at 14:00 IST.",
  },
  {
    q: "How are points and ties calculated?",
    a: "Our interactive scoring calculator uses a WebAssembly module matching the Rust and C++ kernels in this repo: placement points (12 down to 1) plus 1 point per verified elimination. Ties break by higher eliminations.",
  },
];
