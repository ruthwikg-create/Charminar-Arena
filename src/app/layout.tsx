import type { Metadata } from "next";
import { cookies } from "next/headers";
import {
  Allura,
  Barlow,
  Caveat,
  Dancing_Script,
  Great_Vibes,
  Oswald,
  Pacifico,
  Parisienne,
  Pinyon_Script,
  Sacramento,
  Satisfy,
  Yellowtail,
} from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import { isClerkPublicConfigured } from "@/lib/env";
import { getSessionActor, isStaffRole } from "@/lib/auth";
import {
  getPartnersPublic,
  getSiteNavigation,
  getSocialLinksPublic,
} from "@/lib/portal-data";
import { getSiteSettings, isHrefEnabled } from "@/lib/site-settings";
import { getSiteBranding } from "@/lib/site-branding";
import { getActiveSponsorAds } from "@/lib/sponsor-ads";
import { parseThemePreference, THEME_COOKIE_NAME } from "@/lib/theme";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { SmoothMotionProvider } from "@/components/providers/smooth-motion-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { CookieConsentManager } from "@/components/providers/cookie-consent";
import { LiveRefreshListener } from "@/components/providers/live-refresh";

const oswald = Oswald({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-oswald",
  display: "swap",
});

const barlow = Barlow({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-barlow",
  display: "swap",
});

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
      className={`${oswald.variable} ${barlow.variable} ${signatureFontVars}${isInitialDark ? " dark" : ""}`}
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
          <div className="relative z-10 flex min-h-screen flex-col">
            <SiteHeader
              clerkEnabled={clerkEnabled}
              isAdmin={isAdmin}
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
          </div>
          <LiveRefreshListener />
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
          colorPrimary: "#d4121a",
          borderRadius: "2px",
        },
      }}
    >
      {bodyContent}
    </ClerkProvider>
  );
}
