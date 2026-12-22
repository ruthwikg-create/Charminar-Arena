import Link from "next/link";
import { ArrowUpRight, Search } from "lucide-react";
import { getSessionActor, isStaffRole } from "@/lib/auth";
import { checkPageFeature } from "@/lib/feature-guard";
import { getNews } from "@/lib/data";
import { formatIST } from "@/lib/utils";
import { PageBanner } from "@/components/ui/page-banner";

export const metadata = { title: "News" };
export const dynamic = "force-dynamic";

export default async function NewsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; tag?: string; q?: string; preview?: string }>;
}) {
  const sp = await searchParams;
  const wantPreview = sp.preview === "1";
  await checkPageFeature("news", wantPreview);
  const allowDrafts = wantPreview ? isStaffRole((await getSessionActor())?.role) : false;
  const { data: allArticles } = await getNews(allowDrafts);

  const categories = Array.from(new Set(allArticles.map((a) => a.category)));
  const allTags = Array.from(
    new Set(allArticles.flatMap((a) => a.related_tags ?? []).filter(Boolean)),
  );
  const activeCat = sp.category ?? "";
  const activeTag = sp.tag ?? "";
  const q = (sp.q ?? "").trim().toLowerCase();

  const filtered = allArticles.filter((a) => {
    if (activeCat && a.category.toLowerCase() !== activeCat.toLowerCase()) return false;
    if (
      activeTag &&
      !(a.related_tags ?? []).some((t) => t.toLowerCase() === activeTag.toLowerCase())
    ) {
      return false;
    }
    if (
      q &&
      !a.title.toLowerCase().includes(q) &&
      !a.excerpt.toLowerCase().includes(q) &&
      !a.category.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const featured =
    filtered.find((a) => a.is_featured) ?? (!activeCat && !activeTag && !q ? filtered[0] : null);
  const rest = featured ? filtered.filter((a) => a.id !== featured.id) : filtered;

  const buildUrl = (overrides: { category?: string; tag?: string; q?: string }) => {
    const params = new URLSearchParams();
    const cat = overrides.category ?? activeCat;
    const tag = overrides.tag ?? activeTag;
    const query = overrides.q ?? (sp.q ?? "");
    if (cat) params.set("category", cat);
    if (tag) params.set("tag", tag);
    if (query) params.set("q", query);
    const s = params.toString();
    return s ? `/news?${s}` : "/news";
  };

  return (
    <div className="w-full">
      <PageBanner
        eyebrow="Official Dispatches"
        title="News & Updates"
        description="Announcements, ruleset notices, and Hyderabad venue updates."
      />
      <div className="arena-container space-y-10 py-10">

      {/* Category tabs, tag chips & search */}
      <div className="space-y-4 border-b brass-hairline pb-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-2">
            <Link
              href={buildUrl({ category: "" })}
              className={`border px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.16em] ${
                !activeCat
                  ? "border-brass bg-brass text-night"
                  : "border-line bg-night-elevated text-ivory-muted hover:border-brass"
              }`}
            >
              All
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat}
                href={buildUrl({ category: cat })}
                className={`border px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.16em] ${
                  activeCat.toLowerCase() === cat.toLowerCase()
                    ? "border-brass bg-brass text-night"
                    : "border-line bg-night-elevated text-ivory-muted hover:border-brass"
                }`}
              >
                {cat}
              </Link>
            ))}
          </div>

          <form action="/news" method="GET" className="flex gap-2 w-full md:w-80">
            {activeCat ? <input type="hidden" name="category" value={activeCat} /> : null}
            {activeTag ? <input type="hidden" name="tag" value={activeTag} /> : null}
            <label className="relative flex-1 flex items-center">
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-brass" />
              <input
                type="search"
                name="q"
                defaultValue={sp.q ?? ""}
                placeholder="Search news..."
                aria-label="Search news articles"
                className="input-ds h-10 pl-9 py-0"
              />
            </label>
            <button
              type="submit"
              className="border border-black/40 bg-night-elevated px-3.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ivory hover:border-brass cursor-pointer"
            >
              Go
            </button>
          </form>
        </div>

        {allTags.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-ivory-muted">
              Tags:
            </span>
            {activeTag ? (
              <Link
                href={buildUrl({ tag: "" })}
                className="border border-[#8a1111] bg-danger-bg px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-ivory"
              >
                Clear #{activeTag} ×
              </Link>
            ) : null}
            {allTags.map((tag) => (
              <Link
                key={tag}
                href={buildUrl({ tag })}
                className={`border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                  activeTag.toLowerCase() === tag.toLowerCase()
                    ? "border-teal bg-success-bg text-teal-bright"
                    : "border-line bg-night text-ivory-muted hover:border-brass"
                }`}
              >
                #{tag}
              </Link>
            ))}
          </div>
        ) : null}
      </div>

      {/* Featured Article */}
      {featured ? (
        <Link
          href={`/news/${featured.slug}`}
          className="group grid md:grid-cols-12 rounded-lg border border-line-stage border-t-[3px] border-t-brand bg-surface-stage text-white overflow-hidden transition-all hover:border-brand hover:shadow-xl"
        >
          <div className="md:col-span-6 relative min-h-[260px] bg-surface-ad border-b md:border-b-0 md:border-r border-line-stage overflow-hidden">
            <img
              src={featured.cover_url || "/gallery/arch-night.svg"}
              alt={featured.title}
              className="h-full w-full object-cover opacity-90 group-hover:opacity-100 group-hover:scale-[1.02] transition-all duration-300"
            />
          </div>
          <div className="md:col-span-6 p-6 sm:p-10 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-display font-bold uppercase tracking-[0.18em]">
                <span className="rounded-sm bg-brand px-2 py-0.5 text-brand-ink">Featured</span>
                <span className="text-brand">{featured.category}</span>
                <span className="text-fg-on-stage-muted">
                  {formatIST(featured.published_at, { hour: undefined, minute: undefined })}
                </span>
              </div>
              <h2 className="font-display font-extrabold text-3xl sm:text-4xl leading-tight text-white group-hover:text-brand transition-colors">
                {featured.title}
              </h2>
              <p className="text-sm text-fg-on-stage-muted leading-relaxed">{featured.excerpt}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-display font-bold uppercase tracking-[0.16em] text-brand">
              Read Featured Story <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </Link>
      ) : null}

      {rest.length === 0 && !featured ? (
        <div className="panel-ds p-12 text-center text-fg-muted space-y-2">
          <div className="font-display text-xl text-fg">No matching articles</div>
          <p className="text-xs">Try clearing your search, category, or tag filter.</p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {rest.map((a) => (
            <Link
              key={a.id}
              href={`/news/${a.slug}`}
              className="group rounded-md border border-line border-t-[3px] border-t-fg bg-surface-card text-fg overflow-hidden flex flex-col transition-all hover:border-brand hover:border-t-brand hover:shadow-md"
            >
              {a.cover_url ? (
                <img
                  src={a.cover_url}
                  alt={a.title}
                  className="h-44 w-full object-cover opacity-95 group-hover:opacity-100 border-b border-line transition-opacity"
                />
              ) : null}
              <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-display font-bold uppercase tracking-[0.14em]">
                    <span className="rounded-sm bg-brand-tint px-2 py-0.5 text-brand-strong">
                      {a.category}
                    </span>
                    <span className="text-fg-muted">
                      {formatIST(a.published_at, { hour: undefined, minute: undefined }).replace(
                        " IST",
                        "",
                      )}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-xl leading-snug text-fg group-hover:text-brand-strong transition-colors">
                    {a.title}
                  </h3>
                  <p className="text-xs text-fg-muted line-clamp-3">{a.excerpt}</p>
                </div>
                <span className="text-[10px] font-display font-bold uppercase tracking-[0.16em] text-fg group-hover:text-brand-strong inline-flex items-center gap-1">
                  Read Dispatch <ArrowUpRight className="h-3 w-3" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
      </div>
    </div>
  );
}
