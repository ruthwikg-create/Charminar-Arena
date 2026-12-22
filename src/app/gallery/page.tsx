import { getGallery } from "@/lib/data";
import { checkPageFeature } from "@/lib/feature-guard";
import { PageBanner } from "@/components/ui/page-banner";
import { GalleryClient } from "@/components/gallery/gallery-client";

export const metadata = { title: "Gallery" };
export const dynamic = "force-dynamic";

export default async function GalleryPage() {
  await checkPageFeature("gallery");
  const { data } = await getGallery();
  return (
    <div className="w-full">
      <PageBanner
        eyebrow="Albums & Key Art"
        title="Gallery"
        description="Filter by tournament album and tap any visual to inspect it in full size."
      />
      <div className="arena-container py-10">
        <GalleryClient items={data} />
      </div>
    </div>
  );
}
