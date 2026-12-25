import { isSafeExternalUrl } from "@/lib/utils";

/**
 * Fallback banner artwork used only when a game or tournament has no admin-uploaded image.
 * Static game logo images (/img/g1..g4.png) are intentionally excluded so admins add their own.
 */
export const ARENA_GAME_ART: Record<string, string> = {};

export const ARENA_BANNER_FALLBACKS = ["/img/banner.jpg"] as const;

/**
 * Resolves card or banner imagery while excluding legacy `/art/` anime assets and static game logos.
 */
export function resolveArenaArt(
  gameSlug?: string | null,
  ...candidates: Array<string | null | undefined>
): string {
  for (const url of candidates) {
    if (
      url &&
      isSafeExternalUrl(url) &&
      !url.startsWith("/art/") &&
      !/^\/img\/g[1-4]\.png$/i.test(url)
    ) {
      return url;
    }
  }
  return ARENA_GAME_ART[gameSlug ?? ""] ?? "/img/banner.jpg";
}
