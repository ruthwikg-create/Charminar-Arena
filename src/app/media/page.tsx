import { getGames, getTournaments } from "@/lib/data";
import { checkPageFeature } from "@/lib/feature-guard";
import { getMediaVideos } from "@/lib/portal-data";
import { PageBanner } from "@/components/ui/page-banner";
import { MediaVideoGrid } from "@/components/portal/media-video-grid";

export const metadata = { title: "Media & Videos" };
export const dynamic = "force-dynamic";

export default async function MediaPage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string; v?: string; postId?: string }>;
}) {
  const sp = await searchParams;
  await checkPageFeature("media", sp.preview === "1");
  const [videosRes, gamesRes, tournamentsRes] = await Promise.all([
    getMediaVideos(sp.preview === "1"),
    getGames(),
    getTournaments(),
  ]);

  return (
    <div className="w-full">
      <PageBanner
        eyebrow="Highlights, Replays & VODs"
        title="Media"
        description="YouTube-only embeds filtered by category, game, tournament, and keyword."
      />
      <div className="arena-container py-10">
      <MediaVideoGrid
        videos={videosRes.data}
        games={gamesRes.data}
        tournaments={tournamentsRes.data}
        initialVideoId={sp.v ?? sp.postId ?? ""}
      />
      </div>
    </div>
  );
}
