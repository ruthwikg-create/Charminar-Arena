import { isSafeExternalUrl } from "@/lib/utils";

/**
 * Exact non-anime game artwork copied from the user's Figma `code.zip` export (`public/img/`).
 */
export const ARENA_GAME_ART: Record<string, string> = {
  bgmi: "/img/g1.png",
  "free-fire-max": "/img/g2.png",
  "farlight-84": "/img/g3.png",
  "cod-mobile": "/img/g4.png",
};

export const ARENA_BANNER_FALLBACKS = [
  "/img/banner.jpg",
  "/img/g1.png",
  "/img/g2.png",
  "/img/g3.png",
  "/img/g4.png",
] as const;

/**
 * Resolves card or banner imagery while strictly excluding legacy `/art/` anime assets.
 */
export function resolveArenaArt(
  gameSlug?: string | null,
  ...candidates: Array<string | null | undefined>
): string {
  for (const url of candidates) {
    if (url && isSafeExternalUrl(url) && !url.startsWith("/art/")) {
      return url;
    }
  }
  return ARENA_GAME_ART[gameSlug ?? ""] ?? "/img/banner.jpg";
}
