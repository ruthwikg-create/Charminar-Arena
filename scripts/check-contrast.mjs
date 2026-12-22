// Verifies WCAG 2.2 AA contrast (>= 4.5:1 normal text)
// for every semantic light & dark theme token pair in globals.css.
function hexToRgb(hex) {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

const THEMES = {
  light: {
    "--surface": "#F4F5F7",
    "--surface-elevated": "#EAEDF1",
    "--surface-card": "#FFFFFF",
    "--surface-sunken": "#E2E6EC",
    "--surface-header": "#FFFFFF",
    "--surface-stage": "#07090D",
    "--surface-banner": "#0C0F14",
    "--fg": "#0E1116",
    "--fg-secondary": "#2D3542",
    "--fg-muted": "#505A68",
    "--fg-on-stage": "#F5F6F8",
    "--fg-on-stage-muted": "#B6C0CE",
    "--fg-on-banner": "#F5F6F8",
    "--brand": "#F2B035",
    "--brand-strong": "#8F5700",
    "--brand-ink": "#0A0C10",
    "--crimson": "#C81B21",
    "--crimson-text": "#B3171D",
    "--crimson-ink": "#FFFFFF",
    "--cyan": "#0369A1",
    "--cyan-text": "#0369A1",
    "--cyan-ink": "#FFFFFF",
    "--success": "#166534",
    "--danger": "#B91C1C",
    "--on-solid": "#FFFFFF",
  },
  dark: {
    "--surface": "#07070A",
    "--surface-elevated": "#101015",
    "--surface-card": "#0C0C10",
    "--surface-sunken": "#050507",
    "--surface-header": "#07070A",
    "--surface-stage": "#07070A",
    "--surface-banner": "#0C0C10",
    "--fg": "#F4F4F5",
    "--fg-secondary": "#D4D4D8",
    "--fg-muted": "#9CA3AF",
    "--fg-on-stage": "#F4F4F5",
    "--fg-on-stage-muted": "#A1A1AA",
    "--fg-on-banner": "#F4F4F5",
    "--brand": "#FBBF24",
    "--brand-strong": "#FBBF24",
    "--brand-ink": "#07070A",
    "--crimson": "#D4121A",
    "--crimson-text": "#FF6B6E",
    "--crimson-ink": "#FFFFFF",
    "--cyan": "#38BDF8",
    "--cyan-text": "#56DAF4",
    "--cyan-ink": "#06131A",
    "--success": "#4ADE80",
    "--danger": "#F87171",
    "--on-solid": "#0A0C10",
  },
};

const PAIRS = [
  ["--fg", "--surface", 4.5],
  ["--fg", "--surface-elevated", 4.5],
  ["--fg", "--surface-card", 4.5],
  ["--fg", "--surface-header", 4.5],
  ["--fg-secondary", "--surface", 4.5],
  ["--fg-secondary", "--surface-card", 4.5],
  ["--fg-muted", "--surface", 4.5],
  ["--fg-muted", "--surface-card", 4.5],
  ["--fg-muted", "--surface-elevated", 4.5],
  ["--fg-on-stage", "--surface-stage", 4.5],
  ["--fg-on-stage-muted", "--surface-stage", 4.5],
  ["--fg-on-banner", "--surface-banner", 4.5],
  ["--brand-ink", "--brand", 4.5],
  ["--brand-strong", "--surface", 4.5],
  ["--brand-strong", "--surface-card", 4.5],
  ["--brand-strong", "--surface-header", 4.5],
  ["--crimson-ink", "--crimson", 4.5],
  ["--crimson-text", "--surface", 4.5],
  ["--crimson-text", "--surface-card", 4.5],
  ["--cyan-ink", "--cyan", 4.5],
  ["--cyan-text", "--surface-card", 4.5],
  ["--success", "--surface-card", 4.5],
  ["--danger", "--surface-card", 4.5],
  ["--on-solid", "--danger", 4.5],
  ["--brand", "--surface-stage", 4.5],
];

let failures = 0;
for (const [mode, tokens] of Object.entries(THEMES)) {
  process.stdout.write(`\n=== ${mode.toUpperCase()} MODE CONTRAST ===\n`);
  for (const [fg, bg, min] of PAIRS) {
    const ratio = contrast(tokens[fg], tokens[bg]);
    const pass = ratio >= min;
    if (!pass) failures++;
    process.stdout.write(
      `${pass ? "PASS" : "FAIL"} ${fg} (${tokens[fg]}) on ${bg} (${tokens[bg]}): ${ratio.toFixed(2)}:1 (min ${min}:1)\n`,
    );
  }
}

if (failures > 0) {
  console.error(`\n${failures} contrast failure(s) detected.`);
  process.exit(1);
}
process.stdout.write("\nAll semantic theme contrast pairs passed WCAG AA >= 4.5:1!\n");
