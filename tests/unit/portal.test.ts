import { describe, expect, it } from "vitest";
import { buildYouTubeEmbedUrl, buildYouTubeThumbUrl, parseYouTubeVideoId } from "@/lib/youtube";
import { extractMarkdownHeadings, slugifyHeading } from "@/lib/legal";
import {
  DEFAULT_SITE_FEATURES,
  SITE_FEATURE_CATALOG,
  isHomeSectionEnabled,
  isHrefEnabled,
} from "@/lib/site-settings";
import {
  homeBannerSchema,
  homeSectionSchema,
  legalPageSchema,
  mediaVideoSchema,
  siteNavSchema,
} from "@/lib/validation";

describe("YouTube-only URL validation & builders", () => {
  it("accepts valid HTTPS YouTube watch, short, shorts, live, and embed URLs", () => {
    expect(parseYouTubeVideoId("https://www.youtube.com/watch?v=aqz-KE-bpKQ")).toBe("aqz-KE-bpKQ");
    expect(parseYouTubeVideoId("https://youtu.be/M7lc1UVf-VE")).toBe("M7lc1UVf-VE");
    expect(parseYouTubeVideoId("https://www.youtube.com/shorts/aqz-KE-bpKQ")).toBe("aqz-KE-bpKQ");
    expect(parseYouTubeVideoId("https://www.youtube.com/live/aqz-KE-bpKQ")).toBe("aqz-KE-bpKQ");
    expect(parseYouTubeVideoId("https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ")).toBe(
      "aqz-KE-bpKQ",
    );
  });

  it("rejects non-HTTPS, non-YouTube hosts, spoofed subdomains, javascript:, and bad IDs", () => {
    expect(parseYouTubeVideoId("http://www.youtube.com/watch?v=aqz-KE-bpKQ")).toBeNull();
    expect(parseYouTubeVideoId("https://vimeo.com/123456789")).toBeNull();
    expect(parseYouTubeVideoId("https://www.tiktok.com/@user/video/123")).toBeNull();
    expect(parseYouTubeVideoId("https://youtube.com.evil.com/watch?v=aqz-KE-bpKQ")).toBeNull();
    expect(parseYouTubeVideoId("javascript:alert(1)")).toBeNull();
    expect(parseYouTubeVideoId("https://www.youtube.com/watch?v=short")).toBeNull();
  });

  it("builds privacy-enhanced youtube-nocookie embeds and thumbnail URLs", () => {
    expect(buildYouTubeEmbedUrl("aqz-KE-bpKQ")).toBe(
      "https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?rel=0&modestbranding=1",
    );
    expect(buildYouTubeThumbUrl("aqz-KE-bpKQ")).toBe(
      "https://i.ytimg.com/vi/aqz-KE-bpKQ/hqdefault.jpg",
    );
    expect(() => buildYouTubeEmbedUrl("bad-id")).toThrow();
  });
});

describe("Portal CMS Zod schemas", () => {
  it("mediaVideoSchema rejects non-YouTube video links", () => {
    const bad = mediaVideoSchema.safeParse({
      title: "External host",
      youtube_url: "https://vimeo.com/123456789",
    });
    expect(bad.success).toBe(false);

    const good = mediaVideoSchema.safeParse({
      title: "Arena Highlights",
      youtube_url: "https://youtu.be/aqz-KE-bpKQ",
      publish_status: "draft",
      is_visible: false,
    });
    expect(good.success).toBe(true);
  });

  it("blocks javascript: URLs and protocol-relative links in banners, sections, and nav", () => {
    expect(
      homeBannerSchema.safeParse({
        headline: "Bad CTA",
        image_url: "/art/hero-squad.jpg",
        cta_url: "javascript:alert(1)",
      }).success,
    ).toBe(false);

    expect(
      homeSectionSchema.safeParse({
        section_key: "partners",
        title: "Partners",
        cta_href: "//evil.com",
      }).success,
    ).toBe(false);

    expect(
      siteNavSchema.safeParse({
        location: "footer_legal",
        label: "Bad",
        href: "javascript:void(0)",
      }).success,
    ).toBe(false);

    expect(
      legalPageSchema.safeParse({
        slug: "cookies",
        title: "Cookie Policy",
        body_md: "### Cookies\nEssential cookies keep authentication safe.",
      }).success,
    ).toBe(true);
  });
});

describe("Legal Markdown TOC extractor", () => {
  it("extracts ordered unique heading slugs for Table of Contents anchors", () => {
    const headings = extractMarkdownHeadings(
      "### 1. Data We Collect\nParagraph right below.\n\n### 1. Data We Collect\n\n## Rights & Contact",
    );
    expect(headings).toEqual([
      { id: "1-data-we-collect", level: 3, text: "1. Data We Collect" },
      { id: "1-data-we-collect-2", level: 3, text: "1. Data We Collect" },
      { id: "rights-contact", level: 2, text: "Rights & Contact" },
    ]);
    expect(slugifyHeading("!!!")).toBe("section");
  });
});

describe("Admin site-wide feature toggles", () => {
  it("exposes every default feature key in the admin toggle catalog enabled by default", () => {
    const catalogKeys = SITE_FEATURE_CATALOG.map((item) => item.key).sort();
    const defaultKeys = Object.keys(DEFAULT_SITE_FEATURES).sort();
    expect(catalogKeys).toEqual(defaultKeys);
    expect(Object.values(DEFAULT_SITE_FEATURES).every(Boolean)).toBe(true);
  });

  it("hides navigation links cleanly when features are turned off while keeping /privacy reachable", () => {
    const off = {
      ...DEFAULT_SITE_FEATURES,
      media: false,
      registration: false,
      legal_tabs: false,
      tournaments: false,
      news: false,
    };

    expect(isHrefEnabled("/media", off)).toBe(false);
    expect(isHrefEnabled("/media?tab=vod", off)).toBe(false);
    expect(isHrefEnabled("/register/hyderabad-night-crown-bgmi-s1", off)).toBe(false);
    expect(isHrefEnabled("/tournaments", off)).toBe(false);
    expect(isHrefEnabled("/news/sample", off)).toBe(false);
    expect(isHrefEnabled("/terms", off)).toBe(false);
    expect(isHrefEnabled("/cookies", off)).toBe(false);
    expect(isHrefEnabled("/legal/rules", off)).toBe(false);
    // Compliance: Privacy Policy stays reachable even when extra legal tabs are hidden
    expect(isHrefEnabled("/privacy", off)).toBe(true);
    expect(isHrefEnabled("/leaderboards", off)).toBe(true);
  });

  it("gates home sections independently through isHomeSectionEnabled", () => {
    const off = {
      ...DEFAULT_SITE_FEATURES,
      media: false,
      seasons: false,
      social: false,
      hero_slider: false,
    };

    expect(isHomeSectionEnabled("media", off)).toBe(false);
    expect(isHomeSectionEnabled("series", off)).toBe(false);
    expect(isHomeSectionEnabled("social", off)).toBe(false);
    expect(isHomeSectionEnabled("hero", off)).toBe(false);
    expect(isHomeSectionEnabled("standings", off)).toBe(true);
    expect(isHomeSectionEnabled("results", off)).toBe(true);
  });
});
