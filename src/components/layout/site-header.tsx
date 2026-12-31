"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignInButton, UserButton, useAuth } from "@clerk/nextjs";
import { LogIn, Menu, PlaySquare, ShieldCheck, UserPen, UserPlus, X } from "lucide-react";
import { cn, isSafeExternalUrl } from "@/lib/utils";
import type { PartnerItem, SiteNavItem, SponsorAd } from "@/lib/types";
import { DEFAULT_SITE_FEATURES, type SiteFeatures } from "@/lib/site-settings";
import { DEFAULT_SITE_BRANDING, type SiteBranding } from "@/lib/site-branding-shared";
import { SponsorAdBar } from "@/components/layout/sponsor-ad-bar";
import { CharminarLogo } from "@/components/ui/charminar-logo";

const HEADER_NAV_LINKS: Array<{
  id: string;
  label: string;
  href: string;
  feature?: keyof SiteFeatures;
}> = [
  { id: "home", label: "Home", href: "/" },
  { id: "tournaments", label: "Tournaments", href: "/tournaments", feature: "tournaments" },
  { id: "leaderboards", label: "Leaderboards", href: "/leaderboards", feature: "leaderboards" },
  { id: "brackets", label: "Brackets", href: "/brackets", feature: "brackets" },
  { id: "schedule", label: "Schedule", href: "/schedule", feature: "schedule" },
  { id: "teams", label: "Teams", href: "/teams", feature: "teams" },
  { id: "players", label: "Players", href: "/players", feature: "players" },
  { id: "about", label: "About", href: "/about" },
  { id: "media", label: "Media", href: "/media", feature: "media" },
];

export function SiteHeader({
  clerkEnabled,
  isAdmin,
  playerHandle = null,
  navLinks = [],
  features = DEFAULT_SITE_FEATURES,
  sponsorAds = { marquee: [], banners: [] },
  branding = DEFAULT_SITE_BRANDING,
}: {
  clerkEnabled: boolean;
  isAdmin: boolean;
  playerHandle?: string | null;
  navLinks?: SiteNavItem[];
  partnerTeams?: PartnerItem[];
  features?: SiteFeatures;
  sponsorAds?: { marquee: SponsorAd[]; banners: SponsorAd[] };
  branding?: SiteBranding;
}) {
  const profileHref = playerHandle ? `/players/${playerHandle}?edit=1` : "/players";
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Use Admin → Menu & Footer rows once customized in Supabase; otherwise use default links.
  const hasCustomHeaderNav =
    navLinks.length > 0 && !navLinks.every((n) => /^n\d+$/.test(n.id));
  const compactLabel = (label: string) =>
    label
      .replace(/^Schedule\s*\(IST\)$/i, "Schedule")
      .replace(/^Media\s*&\s*Videos$/i, "Media");
  const visibleLinks = hasCustomHeaderNav
    ? navLinks
        .filter((link) => isSafeExternalUrl(link.href) && link.href !== "/admin")
        .map((link) => ({ id: link.id, label: compactLabel(link.label), href: link.href }))
    : HEADER_NAV_LINKS.filter((item) =>
        item.feature ? features[item.feature] !== false : true,
      );

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const closeMenus = () => setOpen(false);
  const watchHref = isSafeExternalUrl(branding.headerWatchHref)
    ? branding.headerWatchHref
    : "/schedule";
  const registerHref = isSafeExternalUrl(branding.headerRegisterHref)
    ? branding.headerRegisterHref
    : features.tournaments
      ? "/tournaments"
      : "/sign-up";

  return (
    <div className="site-global-header sticky top-0 z-40 w-full">
      {!pathname.startsWith("/admin") ? (
        <SponsorAdBar marquee={sponsorAds.marquee} banners={sponsorAds.banners} />
      ) : null}

      <header
        className={cn(
          "relative border-b border-line bg-surface-header/95 backdrop-blur-md text-fg transition-shadow duration-200",
          scrolled ? "shadow-[var(--shadow-md)] border-b-crimson/30" : "",
        )}
      >
        <div className="h-[72px] px-3 sm:px-5 2xl:px-8 flex items-center justify-between gap-2 xl:gap-4 relative">
          <Link
            href="/"
            onClick={closeMenus}
            aria-label={`${branding.siteName} home`}
            className="flex items-center shrink-0"
          >
            <CharminarLogo
              variant="stacked-text"
              size={Math.min(branding.logoHeight, 40)}
              src={branding.logoUrl}
              alt={branding.logoAlt}
              label={branding.siteName}
              compactMobile
            />
          </Link>

          <nav
            aria-label="Primary"
            className="hidden xl:flex h-full flex-1 items-stretch justify-center min-w-0 overflow-hidden"
          >
            {visibleLinks.map((link) => {
              const active =
                link.href === "/"
                  ? pathname === "/"
                  : pathname === link.href || pathname.startsWith(`${link.href}/`);

              return (
                <Link
                  key={link.id}
                  href={link.href}
                  onClick={closeMenus}
                  className={cn(
                    "px-2 2xl:px-3 h-full flex items-center font-display font-semibold text-[11px] 2xl:text-[12px] uppercase whitespace-nowrap shrink-0 border-b-[3px] transition-colors",
                    active
                      ? "border-red-600 text-fg"
                      : "border-transparent text-fg-secondary hover:text-fg",
                  )}
                >
                  {link.label}
                </Link>
              );
            })}

            {isAdmin ? (
              <Link
                href="/admin"
                onClick={closeMenus}
                className={cn(
                  "px-2 2xl:px-3 h-full flex items-center font-display font-semibold text-[11px] 2xl:text-[12px] uppercase whitespace-nowrap shrink-0 border-b-[3px] transition-colors",
                  pathname.startsWith("/admin")
                    ? "border-red-600 text-danger"
                    : "border-transparent text-danger hover:text-red-400",
                )}
              >
                Admin
              </Link>
            ) : null}
          </nav>

          <div className="hidden xl:flex items-center gap-1.5 2xl:gap-2.5 shrink-0">
            {features.media || features.schedule ? (
              <Link
                href={watchHref}
                className="hidden min-[1440px]:inline-flex border border-line-strong hover:border-fg hover:bg-surface-elevated text-fg font-display font-semibold uppercase text-[11px] px-3 h-9 items-center gap-1.5 rounded-sm whitespace-nowrap transition-colors"
              >
                <PlaySquare className="h-3.5 w-3.5 shrink-0" />
                {branding.headerWatchLabel}
              </Link>
            ) : null}

            <Link
              href={registerHref}
              className="bg-crimson hover:bg-crimson-hover text-white font-mono font-semibold uppercase text-[11px] tracking-[0.08em] px-4 h-9 inline-flex items-center gap-1.5 rounded-full whitespace-nowrap transition-all shadow-[0_6px_20px_-6px_rgba(220,31,58,0.65)]"
            >
              {branding.headerRegisterLabel}
            </Link>

            {clerkEnabled ? (
              <ClerkAuthControls isAdmin={isAdmin} profileHref={profileHref} />
            ) : null}
          </div>

          <div className="flex items-center gap-2 xl:hidden">
            {clerkEnabled ? (
              <ClerkMobileTopAuth isAdmin={isAdmin} profileHref={profileHref} />
            ) : null}
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-line text-fg cursor-pointer hover:border-red-600 transition-colors"
              aria-label={open ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {open ? (
          <div className="xl:hidden border-t border-line bg-surface-card px-4 py-4 text-fg shadow-[var(--shadow-lg)]">
            <nav className="grid grid-cols-2 gap-2" aria-label="Mobile navigation">
              {visibleLinks.map((link) => (
                <Link
                  key={link.id}
                  href={link.href}
                  onClick={closeMenus}
                  className="rounded-[2px] border border-line bg-surface-elevated px-3 py-2.5 text-[11px] font-condensed font-semibold uppercase tracking-[0.08em] text-fg hover:border-crimson"
                >
                  {link.label}
                </Link>
              ))}
              <Link
                href="/my-matches"
                onClick={closeMenus}
                className="rounded-[2px] border border-line-strong bg-surface-card px-3 py-2.5 text-[11px] font-condensed font-bold uppercase tracking-[0.08em] text-fg text-center"
              >
                My Matches
              </Link>
              <Link
                href={registerHref}
                onClick={closeMenus}
                className="rounded-[2px] bg-crimson px-3 py-2.5 text-[11px] font-condensed font-extrabold uppercase tracking-[0.08em] text-crimson-ink text-center"
              >
                {branding.headerRegisterLabel}
              </Link>
              {isAdmin ? (
                <Link
                  href="/admin"
                  onClick={closeMenus}
                  className="col-span-2 rounded-[2px] border border-danger bg-danger-bg px-3 py-2.5 text-[11px] font-condensed font-bold uppercase tracking-[0.12em] text-danger text-center"
                >
                  Admin Dashboard
                </Link>
              ) : null}
            </nav>
            {clerkEnabled ? (
              <ClerkMobileAuth isAdmin={isAdmin} profileHref={profileHref} onClose={() => setOpen(false)} />
            ) : null}
          </div>
        ) : null}
      </header>
    </div>
  );
}

function AdminUserButton({
  isAdmin,
  profileHref,
}: {
  isAdmin: boolean;
  profileHref: string;
}) {
  return (
    <UserButton>
      <UserButton.MenuItems>
        <UserButton.Link
          label="Edit Profile"
          labelIcon={<UserPen className="h-3.5 w-3.5" />}
          href={profileHref}
        />
        {isAdmin ? (
          <UserButton.Link
            label="Admin Dashboard"
            labelIcon={<ShieldCheck className="h-3.5 w-3.5" />}
            href="/admin"
          />
        ) : null}
      </UserButton.MenuItems>
    </UserButton>
  );
}

function ClerkAuthControls({
  isAdmin,
  profileHref,
}: {
  isAdmin: boolean;
  profileHref: string;
}) {
  const { isSignedIn } = useAuth();
  if (!isSignedIn) {
    return (
      <div className="flex shrink-0 items-center gap-1.5">
        <Link
          href="/sign-in"
          className="ca-press border border-line-strong hover:border-red-600 text-fg font-display font-bold uppercase text-[11px] px-2.5 h-9 inline-flex items-center gap-1.5 rounded-sm whitespace-nowrap transition-colors"
        >
          <LogIn className="h-3.5 w-3.5 shrink-0" />
          Sign In
        </Link>
        <Link
          href="/sign-up"
          className="ca-press bg-crimson hover:bg-crimson-hover text-crimson-ink font-display font-bold uppercase text-[11px] px-2.5 h-9 inline-flex items-center gap-1.5 rounded-sm whitespace-nowrap transition-colors"
        >
          <UserPlus className="h-3.5 w-3.5 shrink-0" />
          Sign Up
        </Link>
      </div>
    );
  }
  return (
    <div className="inline-flex items-center pl-1">
      <AdminUserButton isAdmin={isAdmin} profileHref={profileHref} />
    </div>
  );
}

function ClerkMobileTopAuth({
  isAdmin,
  profileHref,
}: {
  isAdmin: boolean;
  profileHref: string;
}) {
  const { isSignedIn } = useAuth();
  if (isSignedIn) {
    return (
      <div className="inline-flex items-center">
        <AdminUserButton isAdmin={isAdmin} profileHref={profileHref} />
      </div>
    );
  }
  return (
    <Link
      href="/sign-in"
      className="ca-press inline-flex h-10 items-center gap-1.5 rounded-sm border border-line-strong px-3 text-[11px] font-condensed font-bold uppercase tracking-[0.1em] text-fg transition-colors hover:border-red-600"
    >
      <LogIn className="h-4 w-4" />
      Sign In
    </Link>
  );
}

function ClerkMobileAuth({
  isAdmin,
  profileHref,
  onClose,
}: {
  isAdmin: boolean;
  profileHref: string;
  onClose: () => void;
}) {
  const { isSignedIn } = useAuth();
  return (
    <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
      {!isSignedIn ? (
        <>
          <SignInButton mode="modal">
            <button
              type="button"
              className="flex-1 rounded-[2px] border border-line-strong py-2.5 text-[11px] font-condensed font-bold uppercase tracking-[0.12em] text-fg cursor-pointer"
            >
              Login
            </button>
          </SignInButton>
          <Link
            href="/sign-up"
            className="flex-1 rounded-[2px] bg-crimson py-2.5 text-center text-[11px] font-condensed font-extrabold uppercase tracking-[0.12em] text-crimson-ink"
          >
            Sign Up
          </Link>
        </>
      ) : (
        <div className="flex w-full items-center justify-between gap-2">
          <Link
            href={profileHref}
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#dc1f3a] px-3 py-2 text-[11px] font-condensed font-bold uppercase tracking-[0.12em] text-[#ff5e74]"
          >
            <UserPen className="h-3.5 w-3.5" />
            Edit Profile
          </Link>
          <AdminUserButton isAdmin={isAdmin} profileHref={profileHref} />
        </div>
      )}
    </div>
  );
}
