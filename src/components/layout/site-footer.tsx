import Link from "next/link";
import type { SiteNavItem, SocialLink } from "@/lib/types";
import { DEFAULT_SITE_BRANDING, type SiteBranding } from "@/lib/site-branding-shared";
import { isSafeExternalUrl } from "@/lib/utils";
import { CookieSettingsButton } from "@/components/legal/legal-nav-tabs";
import { CharminarLogo } from "@/components/ui/charminar-logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";

/**
 * Compact footer — keeps the editable brand logo, theme toggle, legal links, cookie settings,
 * social links, and editable copyright. Primary navigation links and Admin live strictly in the header.
 */
export function SiteFooter({
  legalLinks,
  socialLinks,
  branding = DEFAULT_SITE_BRANDING,
}: {
  arenaLinks?: SiteNavItem[];
  legalLinks: SiteNavItem[];
  socialLinks: SocialLink[];
  isAdmin?: boolean;
  branding?: SiteBranding;
}) {
  const year = String(new Date().getFullYear());
  const copyrightText = branding.footerCopyright.replaceAll("{year}", year);

  return (
    <footer className="px-4 lg:px-[42px] pt-6 pb-20 sm:pb-6 mt-4 border-t border-line bg-surface grid gap-4 text-[11px] text-fg-muted">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/" aria-label={`${branding.siteName} home`} className="shrink-0">
          <CharminarLogo
            size={36}
            src={branding.logoUrl}
            alt={branding.logoAlt}
            label={branding.siteName}
          />
        </Link>

        <ThemeToggle className="h-7 w-7 border-line bg-surface-card text-fg-secondary hover:border-red-600 hover:text-fg" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <nav aria-label="Legal" className="flex flex-wrap gap-4">
          <Link href="/about" className="hover:text-fg transition-colors">
            About Us
          </Link>
          {legalLinks
            .filter((l) => isSafeExternalUrl(l.href))
            .map((l) => (
              <Link key={l.id} href={l.href} className="hover:text-fg transition-colors">
                {l.label}
              </Link>
            ))}
          <CookieSettingsButton className="hover:text-fg transition-colors cursor-pointer" />
        </nav>

        {socialLinks.length > 0 ? (
          <nav aria-label="Social" className="flex flex-wrap gap-4">
            {socialLinks
              .filter((s) => isSafeExternalUrl(s.url))
              .map((s) => (
                <a
                  key={s.id}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-fg uppercase transition-colors"
                >
                  {s.label}
                </a>
              ))}
          </nav>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <span>
            Founded by{" "}
            <Link href="/players/ruthwik" className="text-fg hover:text-crimson-text transition-colors">
              @Ruthwik Goparaju
            </Link>
          </span>
          <span aria-hidden="true">·</span>
          <span>{copyrightText}</span>
        </div>
      </div>
    </footer>
  );
}
