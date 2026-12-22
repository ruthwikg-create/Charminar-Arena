import { extractMarkdownHeadings } from "@/lib/legal";
import { checkPageFeature } from "@/lib/feature-guard";
import { getLegalPage, getLegalPagesPublic } from "@/lib/portal-data";
import { SectionHeading } from "@/components/ui/arch-frame";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { CookieSettingsButton, LegalNavTabs } from "@/components/legal/legal-nav-tabs";
import { LegalToc } from "@/components/legal/legal-toc";

export const metadata = { title: "Cookie Policy" };
export const dynamic = "force-dynamic";

export default async function CookiesPage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string }>;
}) {
  const sp = await searchParams;
  const preview = sp.preview === "1";
  await checkPageFeature("legal_tabs", preview);
  const [page, allPages] = await Promise.all([
    getLegalPage("cookies", preview),
    getLegalPagesPublic(preview),
  ]);
  const bodyMd =
    page?.body_md ?? "Cookie policy content can be edited inside Admin → Legal Pages.";
  const headings = extractMarkdownHeadings(bodyMd);

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-6 py-12 sm:px-10">
      <SectionHeading
        as="h1"
        eyebrow={`Effective ${page?.effective_date ?? "2026-12-01"}`}
        title={page?.title ?? "Cookie Policy"}
        description={
          page?.subtitle ?? "Manage essential cookies and optional YouTube embed preferences."
        }
      />
      <LegalNavTabs activeSlug="cookies" pages={allPages} />
      <LegalToc headings={headings} />
      <section className="panel-ds p-6 sm:p-8 space-y-6">
        <SafeMarkdown text={bodyMd} withHeadingIds />
        <div className="border-t brass-hairline pt-4">
          <CookieSettingsButton className="chamfer-sm bg-lac px-5 py-2.5 text-xs font-bold uppercase tracking-[0.16em] text-white hover:bg-lac-bright cursor-pointer" />
        </div>
      </section>
    </div>
  );
}
