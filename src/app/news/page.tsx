import Link from "next/link";
import { getNews } from "@/lib/data";
import { formatIST } from "@/lib/utils";
import { SectionHeading } from "@/components/ui/arch-frame";
import { SampleBanner } from "@/components/ui/sample-banner";

export const metadata = { title: "News" };
export const dynamic = "force-dynamic";

export default async function NewsPage() {
  const { data: articles, meta } = await getNews();
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-12 sm:px-6">
      <SectionHeading
        eyebrow="Dispatches"
        title="News & Updates"
        description="Tournament announcements, fair-play updates, and Hyderabad venue notes."
      />
      <SampleBanner show={meta.isSampleMode} />
      {articles.length === 0 ? (
        <div className="border brass-hairline bg-night-elevated/80 p-12 text-center text-ivory-muted">
          No news published yet.
        </div>
      ) : (
        <div className="grid gap-6">
          {articles.map((a) => (
            <Link
              key={a.id}
              href={`/news/${a.slug}`}
              className="chamfer-sm border brass-hairline bg-night-elevated/90 p-6 hover:border-brass space-y-2"
            >
              <div className="flex flex-wrap items-center gap-3 text-[11px] uppercase tracking-widest">
                <span className="text-teal-bright font-semibold">{a.category}</span>
                <span className="text-ivory-muted">
                  {formatIST(a.published_at, { hour: undefined, minute: undefined })}
                </span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl text-ivory">{a.title}</h2>
              <p className="text-sm text-ivory-muted">{a.excerpt}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
