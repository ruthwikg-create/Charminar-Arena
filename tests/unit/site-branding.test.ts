import { describe, expect, it } from "vitest";
import {
  DEFAULT_SITE_BRANDING,
  SITE_BRANDING_PAGE_KEY,
  mergeSiteBranding,
} from "@/lib/site-branding-shared";
import { pageContentSchema } from "@/lib/validation";
import { renderRoomEmailHtml } from "@/lib/email";

describe("Site branding config (admin-editable)", () => {
  it("uses a page_key accepted by pageContentSchema", () => {
    const res = pageContentSchema.safeParse({
      page_key: SITE_BRANDING_PAGE_KEY,
      title: "Site Branding & Copy",
      subtitle: "",
      body: { branding: DEFAULT_SITE_BRANDING },
    });
    expect(res.success).toBe(true);
  });

  it("returns exact default branding when no saved record exists", () => {
    const b = mergeSiteBranding(null);
    expect(b.logoUrl).toBe("/img/charminar-gold.png");
    expect(b.heroImageUrl).toBe("/img/hero.jpg");
    expect(b.roadmapStages).toHaveLength(10);
    expect(b.gameTiles).toHaveLength(4);
    expect(b.rankShields).toHaveLength(5);
    expect(b.footerCopyright).toContain("{year}");
  });

  it("applies safe overrides while blocking unsafe URLs and legacy /art/ anime paths", () => {
    const b = mergeSiteBranding({
      siteName: "Deccan Championship",
      logoUrl: "/art/char-bgmi.jpg",
      logoHeight: 200,
      heroImageUrl: "https://cdn.example.com/custom-hero.jpg",
      headerRegisterHref: "javascript:alert(1)",
      headerWatchLabel: "Stream Now",
      roadmapStages: [{ title: "OPEN ENTRY", date: "1 MAY", img: "/art/card-codm.jpg" }],
      gameTiles: [{ img: "https://cdn.example.com/g.png", alt: "Custom Game", href: "/tournaments" }],
      footerCopyright: "© {year} Deccan Championship",
    });

    expect(b.siteName).toBe("Deccan Championship");
    expect(b.logoUrl).toBe("/img/charminar-gold.png");
    expect(b.logoHeight).toBe(DEFAULT_SITE_BRANDING.logoHeight);
    expect(b.heroImageUrl).toBe("https://cdn.example.com/custom-hero.jpg");
    expect(b.headerRegisterHref).toBe("/tournaments");
    expect(b.headerWatchLabel).toBe("Stream Now");
    expect(b.roadmapStages[0]).toEqual({
      title: "OPEN ENTRY",
      date: "1 MAY",
      img: "/img/roadmap-01.png",
      description: "Team entry and registration.",
      accent: "#ef4444",
    });
    expect(b.roadmapStages[1]?.title).toBe("IN-GAME QUALIFIERS");
    expect(b.gameTiles[0]).toEqual({
      img: "https://cdn.example.com/g.png",
      alt: "Custom Game",
      href: "/tournaments",
    });
    expect(b.footerCopyright).toBe("© {year} Deccan Championship");
  });

  it("allows underscore page_keys like site_settings for permanent feature-toggle saves", () => {
    expect(
      pageContentSchema.safeParse({
        page_key: "site_settings",
        title: "Site Feature Visibility",
        body: { features: { media: true } },
      }).success,
    ).toBe(true);
  });

  it("renders themed Charminar Arena room email with exact credentials wording", () => {
    const html = renderRoomEmailHtml({
      recipientName: "Aarav",
      teamName: "Deccan Ronin",
      gameName: "BGMI",
      tournamentTitle: "Hyderabad Night Crown",
      matchTitle: "Finals Lobby 1",
      stage: "Grand Finals",
      startsAtIST: "22 Dec 2026, 9:00 PM IST",
      deliveryMode: "include_credentials",
      roomId: "445566",
      roomPassword: "CHARM",
      siteUrl: "https://charminararena.example",
    });
    expect(html).toContain("Your tournament room ID and password is:");
    expect(html).toContain("445566");
    expect(html).toContain("CHARM");
    expect(html).toContain("#07070A");
    expect(html).toContain("#D4121A");
    expect(html).toContain("#FBBF24");
    expect(html).toContain("/img/charminar-gold.png");
  });
});
