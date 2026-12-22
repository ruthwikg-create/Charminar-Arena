import { getSessionActor } from "@/lib/auth";
import { extractMarkdownHeadings } from "@/lib/legal";
import { getSiteSettings } from "@/lib/site-settings";
import { getLegalPage, getLegalPagesPublic } from "@/lib/portal-data";
import { SectionHeading } from "@/components/ui/arch-frame";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { LegalNavTabs } from "@/components/legal/legal-nav-tabs";
import { LegalToc } from "@/components/legal/legal-toc";
import { DeletionRequestForm } from "@/components/privacy/deletion-request-form";

export const metadata = { title: "Privacy & Data Deletion" };
export const dynamic = "force-dynamic";

export default async function PrivacyPage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string }>;
}) {
  const sp = await searchParams;
  const preview = sp.preview === "1";
  const [actor, page, allPages, settings] = await Promise.all([
    getSessionActor(),
    getLegalPage("privacy", preview),
    getLegalPagesPublic(preview),
    getSiteSettings(),
  ]);
  const bodyMd = page?.body_md ?? "Privacy policy content can be edited inside Admin → Legal Pages.";
  const headings = extractMarkdownHeadings(bodyMd);
  const visiblePages = settings.features.legal_tabs
    ? allPages
    : allPages.filter((p) => p.slug === "privacy");

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-6 py-12 sm:px-10">
      <SectionHeading
        as="h1"
        eyebrow={`Effective ${page?.effective_date ?? "2026-12-01"}`}
        title={page?.title ?? "Privacy Policy"}
        description={
          page?.subtitle ??
          "How Charminar Arena protects personal data, minor participants, and room credentials."
        }
      />
      <LegalNavTabs activeSlug="privacy" pages={visiblePages} />
      <LegalToc headings={headings} />

      <section className="panel-ds p-6 sm:p-8">
        <SafeMarkdown text={bodyMd} withHeadingIds />
      </section>

      <section className="border border-danger/45 bg-night-elevated p-6 sm:p-8 space-y-4">
        <h2 className="font-display text-2xl text-ivory">Request Account & Data Deletion</h2>
        <DeletionRequestForm signedIn={Boolean(actor)} />
      </section>
    </div>
  );
}
