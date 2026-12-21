import { getGallery } from "@/lib/data";
import { SectionHeading } from "@/components/ui/arch-frame";
import { SampleBanner } from "@/components/ui/sample-banner";
import { GalleryClient } from "@/components/gallery/gallery-client";

export const metadata = { title: "Gallery" };
export const dynamic = "force-dynamic";

export default async function GalleryPage() {
  const { data, meta } = await getGallery();
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6">
      <SectionHeading
        eyebrow="Albums & Key Art"
        title="Gallery"
        description="Filter by tournament album and tap any visual to inspect it in full size."
      />
      <SampleBanner show={meta.isSampleMode} />
      <GalleryClient items={data} />
    </div>
  );
}
