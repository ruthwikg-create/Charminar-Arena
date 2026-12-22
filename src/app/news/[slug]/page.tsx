import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { getSessionActor, isStaffRole } from "@/lib/auth";
import { checkPageFeature } from "@/lib/feature-guard";
import { getNews, getNewsBySlug } from "@/lib/data";
import { formatIST } from "@/lib/utils";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { NewsShareButton } from "@/components/news/news-share-button";

export const dynamic = "force-dynamic";

export default async function NewsArticlePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  await checkPageFeature("news", sp.preview === "1");
  const allowDrafts = sp.preview === "1" ? isStaffRole((await getSessionActor())?.role) : false;
  const [{ article }, allRes] = await Promise.all([
    getNewsBySlug(slug, allowDrafts),
    getNews(allowDrafts),
  ]);
  if (!article) notFound();

  const all = allRes.data;
  const currentIdx = all.findIndex((a) => a.id === article.id);
  const prevArticle = currentIdx > 0 ? all[currentIdx - 1] : null;
  const nextArticle = currentIdx >= 0 && currentIdx < all.length - 1 ? all[currentIdx + 1] : null;

  const related = all
    .filter((a) => a.id !== article.id)
    .sort((a, b) => {
      const aMatch = a.category === article.category ? 2 : 0;
      const bMatch = b.category === article.category ? 2 : 0;
      return bMatch - aMatch;
    })
    .slice(0, 3);

  return (
    <article className="mx-auto max-w-4xl space-y-10 px-6 py-12 sm:px-10">
      <Link
        href="/news"
        className="text-[11px] font-bold uppercase tracking-[0.2em] text-brass hover:underline"
      >
        ← All News
      </Link>
      <div className="space-y-3 border-b brass-hairline pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold uppercase tracking-[0.2em]">
            <span className="text-teal-bright">{article.category}</span>
            <span className="text-ivory-muted">{formatIST(article.published_at)}</span>
            <span className="text-ivory-muted">By {article.author_name}</span>
          </div>
          <NewsShareButton title={article.title} />
        </div>
        <h1 className="font-display text-3xl sm:text-5xl text-ivory leading-tight">
          {article.title}
        </h1>
      </div>
      {article.cover_url ? (
        <img
          src={article.cover_url}
          alt={article.title}
          className="aspect-[16/9] w-full object-cover border brass-hairline"
        />
      ) : null}
      <SafeMarkdown text={article.body_md} />

      {/* Prev / Next Navigation */}
      {(prevArticle || nextArticle) ? (
        <div className="grid gap-3 sm:grid-cols-2 border-t brass-hairline pt-6">
          {prevArticle ? (
            <Link
              href={`/news/${prevArticle.slug}`}
              className="border brass-hairline bg-night-elevated p-4 hover:border-brass space-y-1"
            >
              <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-brass">
                <ArrowLeft className="h-3 w-3" /> Previous Article
              </div>
              <div className="font-semibold text-ivory text-sm line-clamp-1">
                {prevArticle.title}
              </div>
            </Link>
          ) : (
            <div />
          )}
          {nextArticle ? (
            <Link
              href={`/news/${nextArticle.slug}`}
              className="border brass-hairline bg-night-elevated p-4 text-right hover:border-brass space-y-1"
            >
              <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-brass">
                Next Article <ArrowRight className="h-3 w-3" />
              </div>
              <div className="font-semibold text-ivory text-sm line-clamp-1">
                {nextArticle.title}
              </div>
            </Link>
          ) : null}
        </div>
      ) : null}

      {/* Related Articles */}
      {related.length > 0 ? (
        <section className="space-y-4 border-t brass-hairline pt-8">
          <h2 className="font-display font-black text-2xl text-ivory">Related Articles</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {related.map((r) => (
              <Link
                key={r.id}
                href={`/news/${r.slug}`}
                className="group border brass-hairline bg-night-elevated p-4 flex flex-col justify-between gap-3 hover:border-brass"
              >
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-teal-bright">
                    {r.category}
                  </div>
                  <div className="font-display font-extrabold text-lg leading-tight text-ivory group-hover:text-brass">
                    {r.title}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-brass">
                  Read <ArrowUpRight className="h-3 w-3" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}
