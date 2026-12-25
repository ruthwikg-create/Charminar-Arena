"use client";

import Link from "next/link";
import { Cookie } from "lucide-react";
import type { LegalPage } from "@/lib/types";
import { openCookieSettingsModal } from "@/components/providers/cookie-consent";

const CORE_LEGAL_PATHS = new Set(["privacy", "terms", "cookies"]);

function legalHref(slug: string): string {
  return CORE_LEGAL_PATHS.has(slug) ? `/${slug}` : `/legal/${encodeURIComponent(slug)}`;
}

export function LegalNavTabs({
  activeSlug,
  pages,
}: {
  activeSlug: string;
  pages?: Array<Pick<LegalPage, "slug" | "title">>;
}) {
  const tabs =
    pages && pages.length > 0
      ? pages.map((p) => ({ slug: p.slug, label: p.title, href: legalHref(p.slug) }))
      : [
          { slug: "privacy", label: "Privacy Policy", href: "/privacy" },
          { slug: "terms", label: "Terms of Service", href: "/terms" },
          { slug: "cookies", label: "Cookie Policy", href: "/cookies" },
        ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
      <div className="inline-flex flex-wrap gap-1 rounded-md border border-line bg-[#ece9e1] p-1">
        {tabs.map((t) => {
          const active = activeSlug === t.slug;
          return (
            <Link
              key={t.slug}
              href={t.href}
              className={`rounded px-3.5 py-2 text-[11px] font-display font-bold uppercase tracking-[0.08em] transition-colors ${
                active
                  ? "bg-surface-stage text-fg-on-stage shadow-sm"
                  : "text-fg-secondary hover:bg-surface-card hover:text-fg"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </div>
      <button
        type="button"
        onClick={openCookieSettingsModal}
        className="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-surface-card px-3.5 py-2 text-[11px] font-display font-bold uppercase tracking-[0.1em] text-fg hover:border-brand hover:bg-brand-tint cursor-pointer"
      >
        <Cookie className="h-3.5 w-3.5 text-brand-strong" /> Cookie settings
      </button>
    </div>
  );
}

export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={openCookieSettingsModal}
      className={className ?? "hover:text-brand cursor-pointer text-left"}
    >
      Cookie settings
    </button>
  );
}
