import { notFound } from "next/navigation";
import { extractMarkdownHeadings } from "@/lib/legal";
import { checkPageFeature } from "@/lib/feature-guard";
import { getLegalPage, getLegalPagesPublic } from "@/lib/portal-data";
import { SectionHeading } from "@/components/ui/arch-frame";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { LegalNavTabs } from "@/components/legal/legal-nav-tabs";
import { LegalToc } from "@/components/legal/legal-toc";
import { BackButton } from "@/components/layout/back-button";

export const dynamic = "force-dynamic";

export default async function DynamicLegalPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const preview = sp.preview === "1";
  await checkPageFeature("legal_tabs", preview);
  const [page, allPages] = await Promise.all([
    getLegalPage(slug, preview),
    getLegalPagesPublic(preview),
  ]);
  if (!page) notFound();

  const headings = extractMarkdownHeadings(page.body_md);

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-6 py-12 sm:px-10">
      <BackButton fallbackHref="/" label="Back" />
      <SectionHeading
        as="h1"
        eyebrow={`Effective ${page.effective_date}`}
        title={page.title}
        description={page.subtitle}
      />
      <LegalNavTabs activeSlug={page.slug} pages={allPages} />
      <LegalToc headings={headings} />
      <section className="panel-ds p-6 sm:p-8">
        <SafeMarkdown text={page.body_md} withHeadingIds />
      </section>
    </div>
  );
}
