/**
 * Trophy badge catalog shared by the admin editor and the public profiles.
 * `iconKey` values map to lucide glyphs in `components/players/trophy-badge.tsx`;
 * `tone` selects the metallic colour treatment of the medallion.
 */

export type TrophyTone = "gold" | "silver" | "bronze" | "crimson" | "teal" | "violet";

export interface TrophyKindDef {
  value: string;
  label: string;
  /** lucide icon key resolved in the TrophyBadge component. */
  icon: string;
  tone: TrophyTone;
  /** Sample "why" text used as a fill-in hint in the admin form. */
  hint: string;
}

export const TROPHY_KINDS: TrophyKindDef[] = [
  {
    value: "champion",
    label: "Champion (1st Place)",
    icon: "trophy",
    tone: "gold",
    hint: "Won the tournament grand final.",
  },
  {
    value: "runner_up",
    label: "Runner-Up (2nd Place)",
    icon: "medal",
    tone: "silver",
    hint: "Finished as runner-up in the finals.",
  },
  {
    value: "third_place",
    label: "Third Place",
    icon: "medal",
    tone: "bronze",
    hint: "Finished third on the podium.",
  },
  {
    value: "man_of_the_match",
    label: "Man of the Match",
    icon: "star",
    tone: "gold",
    hint: "Named player of the match for a standout performance.",
  },
  {
    value: "most_kills",
    label: "Most Kills (Top Fragger)",
    icon: "crosshair",
    tone: "crimson",
    hint: "Led the lobby for total eliminations.",
  },
  {
    value: "top_leaderboard",
    label: "Top of Leaderboard",
    icon: "crown",
    tone: "gold",
    hint: "Finished #1 on the season leaderboard.",
  },
  {
    value: "season_mvp",
    label: "Season MVP",
    icon: "award",
    tone: "violet",
    hint: "Most valuable player across the season.",
  },
  {
    value: "clutch",
    label: "Clutch Play",
    icon: "flame",
    tone: "crimson",
    hint: "Pulled off a decisive late-game clutch.",
  },
  {
    value: "survivor",
    label: "Survivor",
    icon: "shield",
    tone: "teal",
    hint: "Last player standing / highest survival time.",
  },
  {
    value: "sharp_shooter",
    label: "Sharp Shooter",
    icon: "target",
    tone: "teal",
    hint: "Best accuracy across the competition.",
  },
  {
    value: "streak",
    label: "Win Streak",
    icon: "zap",
    tone: "silver",
    hint: "Won multiple lobbies back to back.",
  },
  {
    value: "veteran",
    label: "Veteran",
    icon: "swords",
    tone: "silver",
    hint: "Consistent competitor across many seasons.",
  },
  {
    value: "rising_star",
    label: "Rising Star",
    icon: "sparkles",
    tone: "violet",
    hint: "Breakout newcomer of the season.",
  },
];

export const TROPHY_TONES: Record<
  TrophyTone,
  { light: string; mid: string; dark: string; ring: string; ink: string }
> = {
  gold: { light: "#FBE7A1", mid: "#D4A017", dark: "#7A5607", ring: "#FFE9A8", ink: "#3A2A00" },
  silver: { light: "#EDF1F6", mid: "#9AA6B4", dark: "#4C5663", ring: "#E6ECF3", ink: "#232B33" },
  bronze: { light: "#F3C79A", mid: "#B4703A", dark: "#5E3413", ring: "#F6D3AC", ink: "#331C08" },
  crimson: { light: "#FBA9A4", mid: "#C81E1E", dark: "#6E0B0B", ring: "#FFC4C0", ink: "#3B0505" },
  teal: { light: "#A8F0E4", mid: "#12A594", dark: "#065148", ring: "#C3F6EE", ink: "#04302C" },
  violet: { light: "#D8C2FB", mid: "#7C3AED", dark: "#3B1A7A", ring: "#E4D6FE", ink: "#1D0B40" },
};

export function getTrophyKind(iconKey: string | null | undefined): TrophyKindDef {
  return TROPHY_KINDS.find((k) => k.value === iconKey) ?? TROPHY_KINDS[0]!;
}

export function getTrophyTone(iconKey: string | null | undefined) {
  return TROPHY_TONES[getTrophyKind(iconKey).tone];
}
