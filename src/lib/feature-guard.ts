import { notFound } from "next/navigation";
import { getSessionActor, isStaffRole } from "@/lib/auth";
import { getSiteSettings, type SiteFeatureKey, type SiteFeatures } from "@/lib/site-settings";

/**
 * Enforces an admin-controlled feature toggle on a page route.
 * Public visitors receive HTTP 404 when a feature is turned off.
 * Admins may preview hidden features using `?preview=1`.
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
  notFound();
}
