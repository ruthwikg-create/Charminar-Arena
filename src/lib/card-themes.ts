/**
 * Animated player-card skin catalog.
 *
 * Each preset maps to `data-anim` + `data-tone` attributes consumed by the
 * `.player-card-skin` rules in `globals.css`. The `default` preset disables
 * animation so players can keep the classic card. Animated presets also get the
 * shared premium effects (gloss sweep, glow frame, cursor-tracking tilt) from
 * `player-card-skin.tsx`.
 */

export type CardSkinAnim =
  | "none"
  | "aurora"
  | "holo"
  | "scanline"
  | "pulse"
  | "ember"
  | "neon"
  | "grid"
  | "spotlight"
  | "ripple"
  | "glitch"
  | "cosmic"
  | "plasma"
  | "lightning"
  | "circuit"
  | "smoke";

export type CardSkinTone =
  | "gold"
  | "crimson"
  | "teal"
  | "violet"
  | "cyan"
  | "ember"
  | "ice"
  | "toxic"
  | "magenta"
  | "chrome";

export interface CardTheme {
  /** Persisted in `players.card_theme`. */
  value: string;
  label: string;
  anim: CardSkinAnim;
  tone: CardSkinTone;
}

const ANIM_LABELS: Record<CardSkinAnim, string> = {
  none: "Classic",
  aurora: "Aurora",
  holo: "Hologram",
  scanline: "Scanline",
  pulse: "Pulse",
  ember: "Embers",
  neon: "Neon",
  grid: "Data Grid",
  spotlight: "Spotlight",
  ripple: "Ripple",
  glitch: "Glitch",
  cosmic: "Cosmic",
  plasma: "Plasma",
  lightning: "Lightning",
  circuit: "Circuit",
  smoke: "Smoke",
};

const TONE_LABELS: Record<CardSkinTone, string> = {
  gold: "Golden",
  crimson: "Crimson",
  teal: "Teal",
  violet: "Violet",
  cyan: "Cyan",
  ember: "Ember",
  ice: "Frost",
  toxic: "Toxic",
  magenta: "Magenta",
  chrome: "Chrome",
};

/** 15 motion primitives × 5 tones each = 70 distinct animated skins. */
const PRESETS: Array<[CardSkinAnim, CardSkinTone]> = [
  ["aurora", "gold"],
  ["aurora", "teal"],
  ["aurora", "violet"],
  ["aurora", "magenta"],
  ["aurora", "cyan"],
  ["holo", "chrome"],
  ["holo", "cyan"],
  ["holo", "magenta"],
  ["holo", "violet"],
  ["holo", "ice"],
  ["scanline", "toxic"],
  ["scanline", "cyan"],
  ["scanline", "ice"],
  ["scanline", "chrome"],
  ["scanline", "teal"],
  ["pulse", "crimson"],
  ["pulse", "gold"],
  ["pulse", "magenta"],
  ["pulse", "violet"],
  ["pulse", "ember"],
  ["ember", "ember"],
  ["ember", "gold"],
  ["ember", "crimson"],
  ["ember", "toxic"],
  ["ember", "magenta"],
  ["neon", "magenta"],
  ["neon", "cyan"],
  ["neon", "toxic"],
  ["neon", "violet"],
  ["neon", "teal"],
  ["grid", "teal"],
  ["grid", "cyan"],
  ["grid", "chrome"],
  ["grid", "ice"],
  ["grid", "toxic"],
  ["spotlight", "gold"],
  ["spotlight", "chrome"],
  ["spotlight", "ice"],
  ["spotlight", "cyan"],
  ["spotlight", "violet"],
  ["ripple", "cyan"],
  ["ripple", "teal"],
  ["ripple", "violet"],
  ["ripple", "magenta"],
  ["ripple", "gold"],
  ["glitch", "crimson"],
  ["glitch", "toxic"],
  ["glitch", "magenta"],
  ["glitch", "cyan"],
  ["glitch", "chrome"],
  ["cosmic", "violet"],
  ["cosmic", "cyan"],
  ["cosmic", "magenta"],
  ["cosmic", "ice"],
  ["cosmic", "chrome"],
  ["plasma", "toxic"],
  ["plasma", "magenta"],
  ["plasma", "ember"],
  ["plasma", "violet"],
  ["plasma", "cyan"],
  ["lightning", "cyan"],
  ["lightning", "gold"],
  ["lightning", "violet"],
  ["lightning", "chrome"],
  ["lightning", "magenta"],
  ["circuit", "teal"],
  ["circuit", "cyan"],
  ["circuit", "toxic"],
  ["circuit", "gold"],
  ["circuit", "ice"],
  ["smoke", "chrome"],
  ["smoke", "ice"],
  ["smoke", "violet"],
  ["smoke", "crimson"],
  ["smoke", "teal"],
];

export const DEFAULT_CARD_THEME: CardTheme = {
  value: "default",
  label: "Classic (No Animation)",
  anim: "none",
  tone: "chrome",
};

export const CARD_THEMES: CardTheme[] = [
  DEFAULT_CARD_THEME,
  ...PRESETS.map(([anim, tone]) => ({
    value: `${anim}-${tone}`,
    label: `${TONE_LABELS[tone]} ${ANIM_LABELS[anim]}`,
    anim,
    tone,
  })),
];

export const CARD_THEME_VALUES = CARD_THEMES.map((t) => t.value) as [string, ...string[]];

export function getCardTheme(value: string | null | undefined): CardTheme {
  return CARD_THEMES.find((t) => t.value === value) ?? DEFAULT_CARD_THEME;
}
