import type { Metadata } from "next";
import { Barlow, Barlow_Condensed, Dela_Gothic_One } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import { isClerkPublicConfigured } from "@/lib/env";
import { getSessionActor } from "@/lib/auth";
import { ArenaCanvas } from "@/components/three/arena-canvas";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { SmoothMotionProvider } from "@/components/providers/smooth-motion-provider";

const delaGothic = Dela_Gothic_One({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-dela-gothic",
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  weight: ["600", "700", "800", "900"],
  subsets: ["latin"],
  variable: "--font-condensed",
  display: "swap",
});

const barlow = Barlow({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-barlow",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Charminar Arena — Hyderabad Esports Platform",
    template: "%s | Charminar Arena",
  },
  description:
    "Competitive community esports tournaments near Hyderabad for BGMI, Call of Duty: Mobile, Free Fire MAX, and Farlight 84. Free entry Season 1.",
  icons: { icon: "/logo.svg" },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const clerkEnabled = isClerkPublicConfigured();
  const actor = clerkEnabled ? await getSessionActor() : null;
  const isAdmin = actor?.role === "admin";

  const bodyContent = (
    <html lang="en" className={`${delaGothic.variable} ${barlowCondensed.variable} ${barlow.variable}`}>
      <body className="antialiased selection:bg-lac selection:text-ivory">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-brass focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-night"
        >
          Skip to main content
        </a>
        <ArenaCanvas />
        <div className="relative z-10 flex min-h-screen flex-col">
          <SiteHeader clerkEnabled={clerkEnabled} isAdmin={isAdmin} />
          <main id="main-content" className="flex-1">
            <SmoothMotionProvider>{children}</SmoothMotionProvider>
          </main>
          <SiteFooter />
        </div>
      </body>
    </html>
  );

  if (!clerkEnabled) {
    return bodyContent;
  }

  return (
    <ClerkProvider
      appearance={{
        variables: {
          colorPrimary: "#D7263D",
          colorBackground: "#141020",
        },
      }}
    >
      {bodyContent}
    </ClerkProvider>
  );
}
