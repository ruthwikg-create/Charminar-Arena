/**
 * Cursive / signature font catalog.
 *
 * Each entry maps to a `next/font` CSS variable declared in `src/app/layout.tsx`
 * and applied inline as `font-family: var(--font-sig-*)` on the signature text.
 * The `classic` entry keeps the original serif-italic treatment (no new font).
 */

export interface SignatureFont {
  /** Persisted in `players.signature_font`. */
  value: string;
  label: string;
  /** CSS font-family value, or null to use the classic serif treatment. */
  family: string | null;
}

export const SIGNATURE_FONTS: SignatureFont[] = [
  { value: "classic", label: "Classic Serif (Default)", family: null },
  { value: "great-vibes", label: "Great Vibes", family: "var(--font-sig-great-vibes)" },
  { value: "dancing-script", label: "Dancing Script", family: "var(--font-sig-dancing-script)" },
  { value: "sacramento", label: "Sacramento", family: "var(--font-sig-sacramento)" },
  { value: "allura", label: "Allura", family: "var(--font-sig-allura)" },
  { value: "parisienne", label: "Parisienne", family: "var(--font-sig-parisienne)" },
  { value: "pinyon-script", label: "Pinyon Script", family: "var(--font-sig-pinyon-script)" },
  { value: "satisfy", label: "Satisfy", family: "var(--font-sig-satisfy)" },
  { value: "yellowtail", label: "Yellowtail", family: "var(--font-sig-yellowtail)" },
  { value: "pacifico", label: "Pacifico", family: "var(--font-sig-pacifico)" },
  { value: "caveat", label: "Caveat", family: "var(--font-sig-caveat)" },
];

export const DEFAULT_SIGNATURE_FONT: SignatureFont = SIGNATURE_FONTS[0]!;

export const SIGNATURE_FONT_VALUES = SIGNATURE_FONTS.map((f) => f.value) as [string, ...string[]];

export function getSignatureFont(value: string | null | undefined): SignatureFont {
  return SIGNATURE_FONTS.find((f) => f.value === value) ?? DEFAULT_SIGNATURE_FONT;
}
