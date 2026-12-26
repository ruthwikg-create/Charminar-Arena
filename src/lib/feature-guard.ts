import { redirect } from "next/navigation";
import { getSessionActor, isStaffRole } from "@/lib/auth";
import { getSiteSettings, type SiteFeatureKey, type SiteFeatures } from "@/lib/site-settings";

function fallbackRouteForFeature(key: SiteFeatureKey): string {
  switch (key) {
    case "brackets":
    case "schedule":
    case "leaderboards":
    case "teams":
    case "registration":
      return "/tournaments";
    default:
      return "/";
  }
}

/**
 * Enforces an admin-controlled feature toggle on a page route.
 * Instead of showing a confusing 404 "Page Not Found" screen when a section
 * is switched off, public visitors are redirected cleanly to the relevant active page.
 * Admins may still preview hidden features using `?preview=1`.
 */
export async function checkPageFeature(
  key: SiteFeatureKey,
  previewFlag?: boolean,
): Promise<{ features: SiteFeatures; hiddenPreview: boolean }> {
  const settings = await getSiteSettings();
  if (settings.features[key]) {
    return { features: settings.features, hiddenPreview: false };
  }
  if (previewFlag) {
    const actor = await getSessionActor();
    if (actor && isStaffRole(actor.role)) {
      return { features: settings.features, hiddenPreview: true };
    }
  }
  redirect(fallbackRouteForFeature(key));
}
