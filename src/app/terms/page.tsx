import { extractMarkdownHeadings } from "@/lib/legal";
import { checkPageFeature } from "@/lib/feature-guard";
import { getLegalPage, getLegalPagesPublic } from "@/lib/portal-data";
import { SectionHeading } from "@/components/ui/arch-frame";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { LegalNavTabs } from "@/components/legal/legal-nav-tabs";
import { LegalToc } from "@/components/legal/legal-toc";

export const metadata = { title: "Terms of Service" };
export const dynamic = "force-dynamic";

export default async function TermsPage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string }>;
}) {
  const sp = await searchParams;
  const preview = sp.preview === "1";
  await checkPageFeature("legal_tabs", preview);
  const [page, allPages] = await Promise.all([
    getLegalPage("terms", preview),
    getLegalPagesPublic(preview),
  ]);
  const bodyMd = page?.body_md ?? "Terms content can be edited inside Admin → Legal Pages.";
  const headings = extractMarkdownHeadings(bodyMd);

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-6 py-12 sm:px-10">
      <SectionHeading
        as="h1"
        eyebrow={`Effective ${page?.effective_date ?? "2026-12-01"}`}
        title={page?.title ?? "Terms of Service"}
        description={page?.subtitle ?? "Rules for fair participation on Charminar Arena."}
      />
      <LegalNavTabs activeSlug="terms" pages={allPages} />
      <LegalToc headings={headings} />
      <section className="panel-ds p-6 sm:p-8">
        <SafeMarkdown text={bodyMd} withHeadingIds />
      </section>
    </div>
  );
}
