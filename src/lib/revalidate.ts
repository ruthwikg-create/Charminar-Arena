import { revalidatePath } from "next/cache";

/**
 * Invalidates Next.js route cache immediately after an admin mutation so
 * Server Components reflect saved changes on the very next load.
 */
export function revalidateForResource(resource: string, slug?: string | null): void {
  try {
    // Always invalidate the shared layout/home tree so admin edits appear immediately everywhere
    revalidatePath("/", "layout");
    switch (resource) {
      case "home_banners":
      case "home_sections":
      case "partners":
      case "social_links":
      case "social_posts":
      case "seasons":
      case "games":
        revalidatePath("/");
        revalidatePath("/tournaments");
        break;
      case "site_navigation":
      case "page_content":
      case "sponsor_ads":
        revalidatePath("/", "layout");
        break;
      case "legal_pages":
        revalidatePath("/privacy");
        revalidatePath("/terms");
        revalidatePath("/cookies");
        if (slug) revalidatePath(`/legal/${slug}`);
        break;
      case "tournaments":
        revalidatePath("/");
        revalidatePath("/tournaments");
        revalidatePath("/schedule");
        if (slug) {
          revalidatePath(`/tournaments/${slug}`);
          revalidatePath(`/register/${slug}`);
        }
        break;
      case "matches":
        revalidatePath("/");
        revalidatePath("/schedule");
        revalidatePath("/brackets");
        revalidatePath("/my-matches");
        break;
      case "scores":
      case "points_rules":
      case "season_standings":
        revalidatePath("/");
        revalidatePath("/leaderboards");
        break;
      case "teams":
        revalidatePath("/teams");
        if (slug) revalidatePath(`/teams/${slug}`);
        break;
      case "players":
        revalidatePath("/players");
        if (slug) revalidatePath(`/players/${slug}`);
        break;
      case "trophies":
        revalidatePath("/players");
        revalidatePath("/teams");
        break;
      case "badges":
      case "player_badges":
        revalidatePath("/players");
        break;
      case "news":
        revalidatePath("/");
        revalidatePath("/news");
        if (slug) revalidatePath(`/news/${slug}`);
        break;
      case "gallery":
        revalidatePath("/");
        revalidatePath("/gallery");
        break;
      case "media_videos":
        revalidatePath("/");
        revalidatePath("/media");
        break;
      case "registrations":
        revalidatePath("/my-matches");
        revalidatePath("/tournaments");
        break;
      default:
        break;
    }
  } catch {
    // Safe no-op outside a Next.js request context (e.g., Vitest unit tests)
  }
}
