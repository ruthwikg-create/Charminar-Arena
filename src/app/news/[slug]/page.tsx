import Link from "next/link";
import { notFound } from "next/navigation";
import { getNewsBySlug } from "@/lib/data";
import { formatIST } from "@/lib/utils";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { SampleBanner } from "@/components/ui/sample-banner";

export const dynamic = "force-dynamic";

export default async function NewsArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { article, meta } = await getNewsBySlug(slug);
  if (!article) notFound();

  return (
    <article className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <Link
        href="/news"
        className="text-xs font-semibold uppercase tracking-widest text-brass hover:underline"
      >
        ← All News
      </Link>
      <SampleBanner show={meta.isSampleMode} />
      <div className="space-y-3 border-b brass-hairline pb-6">
        <div className="flex flex-wrap items-center gap-3 text-xs uppercase tracking-widest">
          <span className="text-teal-bright font-semibold">{article.category}</span>
          <span className="text-ivory-muted">{formatIST(article.published_at)}</span>
          <span className="text-ivory-muted">By {article.author_name}</span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl text-ivory">{article.title}</h1>
      </div>
      {article.cover_url ? (
        <img
          src={article.cover_url}
          alt={article.title}
          className="aspect-[16/9] w-full object-cover border brass-hairline"
        />
      ) : null}
      <SafeMarkdown text={article.body_md} />
    </article>
  );
}
