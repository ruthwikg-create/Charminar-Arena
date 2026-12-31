import { Suspense } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import {
  Allura,
  Anton,
  Barlow,
  Caveat,
  Caveat_Brush,
  Cinzel,
  Dancing_Script,
  East_Sea_Dokdo,
  Great_Vibes,
  IBM_Plex_Mono,
  Kalam,
  Pacifico,
  Parisienne,
  Permanent_Marker,
  Pinyon_Script,
  Rock_Salt,
  Sacramento,
  Satisfy,
  Sedgwick_Ave_Display,
  Yellowtail,
} from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import { isClerkPublicConfigured } from "@/lib/env";
import { getSessionActor, isStaffRole, isSuperAdminRole } from "@/lib/auth";
import {
  getPartnersPublic,
  getSiteNavigation,
  getSocialLinksPublic,
} from "@/lib/portal-data";
import { getSiteSettings, isHrefEnabled } from "@/lib/site-settings";
import { getSiteBranding } from "@/lib/site-branding";
import { getActiveSponsorAds } from "@/lib/sponsor-ads";
import { getPageContent } from "@/lib/data";
import { parseThemePreference, THEME_COOKIE_NAME } from "@/lib/theme";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PublicShell } from "@/components/layout/public-shell";
import { SmoothMotionProvider } from "@/components/providers/smooth-motion-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { CookieConsentManager } from "@/components/providers/cookie-consent";
import { LiveRefreshListener } from "@/components/providers/live-refresh";
import { LiveSiteEditor } from "@/components/admin/live-site-editor";

// Moonlit Obsidian & Smoked Crimson-Ink Typography (matching Charminar Arena hero)
const anton = Anton({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-anton",
  display: "swap",
});
const barlow = Barlow({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-barlow",
  display: "swap",
});
const ibmPlexMono = IBM_Plex_Mono({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-ibm-plex-mono",
  display: "swap",
});
const eastSeaDokdo = East_Sea_Dokdo({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-brush",
  display: "swap",
});
const sedgwickDisplay = Sedgwick_Ave_Display({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-brush-sedgwick",
  display: "swap",
});
const permanentMarker = Permanent_Marker({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-brush-marker",
  display: "swap",
});
const caveatBrush = Caveat_Brush({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-brush-caveat",
  display: "swap",
});
const kalamBold = Kalam({
  weight: "700",
  subsets: ["latin"],
  variable: "--font-brush-kalam",
  display: "swap",
});
const rockSalt = Rock_Salt({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-brush-salt",
  display: "swap",
});
const cinzel = Cinzel({
  weight: ["600", "700", "900"],
  subsets: ["latin"],
  variable: "--font-cinzel",
  display: "swap",
});
const brushFontVars = [
  cinzel.variable,
  eastSeaDokdo.variable,
  sedgwickDisplay.variable,
  permanentMarker.variable,
  caveatBrush.variable,
  kalamBold.variable,
  rockSalt.variable,
].join(" ");

// Cursive signature fonts available for player signatures (see lib/signature-fonts.ts).
const greatVibes = Great_Vibes({ weight: "400", subsets: ["latin"], variable: "--font-sig-great-vibes", display: "swap" });
const dancingScript = Dancing_Script({ weight: "400", subsets: ["latin"], variable: "--font-sig-dancing-script", display: "swap" });
const sacramento = Sacramento({ weight: "400", subsets: ["latin"], variable: "--font-sig-sacramento", display: "swap" });
const allura = Allura({ weight: "400", subsets: ["latin"], variable: "--font-sig-allura", display: "swap" });
const parisienne = Parisienne({ weight: "400", subsets: ["latin"], variable: "--font-sig-parisienne", display: "swap" });
const pinyonScript = Pinyon_Script({ weight: "400", subsets: ["latin"], variable: "--font-sig-pinyon-script", display: "swap" });
const satisfy = Satisfy({ weight: "400", subsets: ["latin"], variable: "--font-sig-satisfy", display: "swap" });
const yellowtail = Yellowtail({ weight: "400", subsets: ["latin"], variable: "--font-sig-yellowtail", display: "swap" });
const pacifico = Pacifico({ weight: "400", subsets: ["latin"], variable: "--font-sig-pacifico", display: "swap" });
const caveat = Caveat({ weight: "400", subsets: ["latin"], variable: "--font-sig-caveat", display: "swap" });

const signatureFontVars = [
  greatVibes.variable,
  dancingScript.variable,
  sacramento.variable,
  allura.variable,
  parisienne.variable,
  pinyonScript.variable,
  satisfy.variable,
  yellowtail.variable,
  pacifico.variable,
  caveat.variable,
].join(" ");

export const metadata: Metadata = {
  title: {
    default: "Charminar Arena — Battle Beyond Limits",
    template: "%s | Charminar Arena",
  },
  description:
    "Competitive community esports tournaments near Hyderabad for BGMI, Free Fire MAX, Farlight 84, and Call of Duty: Mobile. Free entry active brackets.",
  icons: {
    icon: [{ url: "/favicon-figma.png", type: "image/png" }],
    apple: "/favicon-figma.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const clerkEnabled = isClerkPublicConfigured();
  const cookieStore = await cookies();
  const initialTheme = parseThemePreference(cookieStore.get(THEME_COOKIE_NAME)?.value);

  const [actor, navItems, socialLinks, partners, settings, branding, sponsorAds] = await Promise.all([
    clerkEnabled ? getSessionActor() : Promise.resolve(null),
    getSiteNavigation(),
    getSocialLinksPublic(),
    getPartnersPublic(),
    getSiteSettings(),
    getSiteBranding(),
    getActiveSponsorAds(),
  ]);
  const isAdmin = isStaffRole(actor?.role);
  const canEditWebsite = isSuperAdminRole(actor?.role);
  const aboutContent = canEditWebsite ? await getPageContent("about") : null;
  const aboutBody = (aboutContent?.content?.body ?? {}) as Record<string, string>;
  const features = settings.features;
  const partnerTeams =
    features.teams && features.partners
      ? partners.filter((p) => p.kind === "partner_team").slice(0, 10)
      : [];

  const headerLinks = navItems.filter(
    (n) => n.location === "header" && isHrefEnabled(n.href, features),
  );
  const footerArena = navItems.filter(
    (n) => n.location === "footer_arena" && isHrefEnabled(n.href, features),
  );
  const footerLegal = navItems.filter(
    (n) => n.location === "footer_legal" && isHrefEnabled(n.href, features),
  );

  // Default to Dark Obsidian mode unless the user explicitly chose Light
  const isInitialDark = initialTheme !== "light";

  const bodyContent = (
    <html
      lang="en"
      className={`${anton.variable} ${barlow.variable} ${ibmPlexMono.variable} ${brushFontVars} ${signatureFontVars}${isInitialDark ? " dark" : ""}`}
      data-theme={isInitialDark ? "dark" : "light"}
      suppressHydrationWarning
    >
      <body className="antialiased selection:bg-crimson selection:text-crimson-ink">
        <ThemeProvider initialPreference={initialTheme}>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-sm focus:bg-crimson focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-crimson-ink"
          >
            Skip to main content
          </a>
          <PublicShell>
            <SiteHeader
              clerkEnabled={clerkEnabled}
              isAdmin={isAdmin}
              playerHandle={actor?.playerHandle ?? null}
              navLinks={headerLinks}
              partnerTeams={partnerTeams}
              features={features}
              sponsorAds={sponsorAds}
              branding={branding}
            />
            <main id="main-content" className="flex-1">
              <SmoothMotionProvider>{children}</SmoothMotionProvider>
            </main>
            <SiteFooter
              arenaLinks={footerArena}
              legalLinks={footerLegal}
              socialLinks={features.social ? socialLinks : []}
              isAdmin={isAdmin}
              branding={branding}
            />
          </PublicShell>
          <LiveRefreshListener />
          {canEditWebsite ? (
            <Suspense fallback={null}>
              <LiveSiteEditor
                initialBranding={branding}
                initialAbout={{
                  title: aboutContent?.content?.title,
                  subtitle: aboutContent?.content?.subtitle,
                  intro: aboutBody.intro,
                  mission: aboutBody.mission,
                  training_note: aboutBody.training_note,
                  founder_name: aboutBody.founder_name,
                  founder_handle: aboutBody.founder_handle,
                  founder_profile_url: aboutBody.founder_profile_url,
                  instagram_url: aboutBody.instagram_url,
                  instagram_handle: aboutBody.instagram_handle,
                }}
              />
            </Suspense>
          ) : null}
          <CookieConsentManager
            copy={{
              text: branding.cookieText,
              policyLabel: branding.cookiePolicyLabel,
              acceptLabel: branding.cookieAcceptLabel,
              necessaryLabel: branding.cookieNecessaryLabel,
              customiseLabel: branding.cookieCustomiseLabel,
            }}
          />
        </ThemeProvider>
      </body>
    </html>
  );

  if (!clerkEnabled) {
    return bodyContent;
  }

  return (
    <ClerkProvider
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
      appearance={{
        variables: {
          colorPrimary: "#dc1f3a",
          colorBackground: isInitialDark ? "#0b090d" : "#ffffff",
          borderRadius: "4px",
        },
      }}
    >
      {bodyContent}
    </ClerkProvider>
  );
}
