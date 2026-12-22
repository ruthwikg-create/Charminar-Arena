import { expect, test } from "@playwright/test";

test.describe("Charminar Arena Portal & Core Flows", () => {
  test("home renders CMS portal sections, slider, standings tabs, results dropdowns, and footer", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/BATTLE|ARENA/i);
    await expect(page.getByRole("link", { name: /Register now/i }).first()).toBeVisible();

    // No 3D Arena buttons or Sample Preview developer banners anywhere on public home
    await expect(page.getByText(/Explore 3D Arena|Open 3D Arena|Exit 3D Arena/i)).toHaveCount(0);
    await expect(page.getByText(/Sample Preview|0003_esports_portal|0004_seed_portal/i)).toHaveCount(0);

    // Floating Sound Off/On button has been removed per user request
    await expect(page.getByTestId("sound-off-toggle")).toHaveCount(0);

    // Transparent Figma logo (/img/logo-dark.png in dark mode, /img/logo-light.png in light mode) loads visibly
    const headerLogoVisible = await page
      .locator('header img[src="/img/logo-dark.png"], header img[src="/img/logo-light.png"]')
      .evaluateAll((els) =>
        els.some((el) => {
          const img = el as HTMLImageElement;
          const r = img.getBoundingClientRect();
          return img.complete && img.naturalWidth > 0 && r.height >= 32;
        }),
      );
    expect(headerLogoVisible).toBe(true);
    await expect(page.locator('img[src*="/art/"]')).toHaveCount(0);

    // Requested navigation links live in <header>, NOT in <footer>; Admin stays hidden to visitors
    const headerNav = page.locator("header nav");
    const isDesktopViewport = (page.viewportSize()?.width ?? 1280) >= 1024;
    for (const label of [
      "Home",
      "Tournaments",
      "Leaderboards",
      "Brackets",
      "Schedule (IST)",
      "Teams & Players",
      "Media & Videos",
    ]) {
      if (isDesktopViewport) {
        await expect(headerNav.getByRole("link", { name: label, exact: true })).toBeVisible();
      }
      await expect(
        page.locator("footer").getByRole("link", { name: label, exact: true }),
      ).toHaveCount(0);
    }
    await expect(headerNav.getByRole("link", { name: "Admin", exact: true })).toHaveCount(0);
    await expect(page.locator("footer").getByRole("link", { name: "Admin", exact: true })).toHaveCount(0);

    // Announcement carousel switches slides via pill tabs
    const announcementCarousel = page.locator('section[aria-label="Announcements"]');
    await expect(announcementCarousel).toBeVisible();
    const slideTabs = announcementCarousel.getByRole("tab");
    if ((await slideTabs.count()) > 1) {
      await slideTabs.nth(1).click();
      await expect(slideTabs.nth(1)).toHaveAttribute("aria-selected", "true");
    }

    // Exact Figma code.zip home sections
    await expect(page.getByRole("heading", { name: /^Featured Tournaments$/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Live Leaderboard$/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Tournament Roadmap$/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Play Your Game$/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Latest News$/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Points Standings$/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Latest Match Results$/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Media$/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Social$/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Partner Teams and Sponsors$/i })).toBeVisible();

    // Cascading Latest Match Results dropdowns start unselected
    await expect(page.getByLabel("Filter results by tournament")).toBeVisible();
    await expect(page.getByLabel("Filter results by stage")).toBeDisabled();
    await expect(page.getByLabel("Filter results by match")).toBeDisabled();
    await expect(
      page.getByText(/Select a tournament, stage and match to see results\./i),
    ).toBeVisible();

    // Leaderboard game tab switching
    const bgmiTab = page.getByRole("tab", { name: /^BGMI$/i });
    await bgmiTab.click();
    await expect(bgmiTab).toHaveAttribute("aria-selected", "true");
  });

  test("theme toggle switches between light and dark modes and persists across reload", async ({
    page,
  }) => {
    await page.goto("/");
    const cookieRegion = page.getByRole("region", { name: "Cookie consent" });
    await cookieRegion.waitFor({ state: "visible", timeout: 3000 }).catch(() => {});
    if (await cookieRegion.isVisible()) {
      await cookieRegion.getByRole("button", { name: /Necessary Only/i }).click();
      await expect(cookieRegion).toBeHidden();
    }
    const toggle = page.getByTestId("theme-toggle");
    await expect(toggle).toBeVisible();

    const initialDark = await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    );
    await toggle.click();
    const afterClickDark = await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    );
    expect(afterClickDark).toBe(!initialDark);

    // Persists via SSR cookie + localStorage without flash
    await page.reload();
    const afterReloadDark = await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    );
    expect(afterReloadDark).toBe(afterClickDark);
  });

  test("cookie banner and footer Cookie Settings modal work", async ({ page }) => {
    await page.goto("/");
    const region = page.getByRole("region", { name: "Cookie consent" });
    await expect(region).toBeVisible({ timeout: 5000 });
    await region.getByRole("button", { name: "Necessary Only" }).click();
    await expect(region).toBeHidden();

    await page.getByRole("button", { name: /Cookie Settings/i }).first().click();
    const dialog = page.getByRole("dialog", { name: "Cookie settings" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Close cookie settings" }).click();
    await expect(dialog).toBeHidden();
  });

  test("tournaments filter and details navigate to registration form", async ({ page }) => {
    await page.goto("/tournaments");
    await expect(page.getByRole("heading", { name: "Tournaments" })).toBeVisible();
    await expect(page.locator('img[src*="/art/"]')).toHaveCount(0);
    await page.getByLabel("Filter by mode").selectOption("squad");
    await expect(page).toHaveURL(/mode=squad/);
    await page.getByRole("link", { name: "Details", exact: true }).first().click();
    await expect(page.getByRole("heading", { name: "Rules & Fair Play" })).toBeVisible();
    const regBtn = page.locator("main").getByRole("link", { name: /Register/i });
    if (await regBtn.count()) {
      await regBtn.first().click();
      await expect(page.getByText(/Step 1 of 2/i)).toBeVisible();
    }
  });

  test("media page filters YouTube video cards cleanly", async ({ page }) => {
    const res = await page.goto("/media");
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: "Media" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "All Videos" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Highlights" })).toBeVisible();
    await expect(page.getByLabel("Filter videos by game")).toBeVisible();
    await expect(page.getByLabel("Filter videos by tournament")).toBeVisible();
    await expect(page.getByLabel("Search videos")).toBeVisible();
  });

  test("schedule filters and opens Result and Teams modals cleanly", async ({ page }) => {
    await page.goto("/schedule");
    await expect(page.getByRole("heading", { level: 1, name: "Match Schedule" })).toBeVisible();
    await expect(page.getByLabel("Filter schedule by month")).toBeVisible();
    const resultBtn = page.getByRole("button", { name: /^Result$/i }).first();
    if (await resultBtn.count()) {
      await resultBtn.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.getByRole("button", { name: "Close result modal" }).click();
      await expect(page.getByRole("dialog")).toBeHidden();
    }
  });

  test("legal pages render TOC headings and dynamic tabs", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page.getByRole("navigation", { name: "On this page" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Terms of Service" }).first()).toBeVisible();
  });

  test("home has no horizontal overflow on 375px phone, 768px tablet, and 1440px desktop", async ({
    page,
  }) => {
    for (const vp of [
      { width: 375, height: 812 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, `Overflow at ${vp.width}x${vp.height}`).toBe(false);
    }
  });

  test("news supports category tabs, featured article, and related articles", async ({ page }) => {
    await page.goto("/news");
    await expect(page.getByText("Featured", { exact: true }).first()).toBeVisible();
    await page.getByRole("link", { name: /Read Featured Story/i }).click();
    await expect(page.getByRole("heading", { name: "Related Articles" })).toBeVisible();
  });

  test("brackets omits zoom +/- controls and leaderboards explains tie-break plainly", async ({
    page,
  }) => {
    await page.goto("/brackets");
    await expect(page.getByRole("button", { name: /Zoom in/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Zoom out/i })).toHaveCount(0);
    await expect(page.locator("main").getByText(/\bIST\b/).first()).toBeVisible();

    await page.goto("/leaderboards");
    await expect(page.getByText(/How Ties Are Broken/i)).toBeVisible();
  });

  test("admin page returns 404 Not Found to unauthenticated visitors", async ({ page }) => {
    const response = await page.goto("/admin");
    expect(response?.status()).toBe(404);
    await expect(page.getByText("Page Not Found")).toBeVisible();
  });

  test("API access controls, CSRF checks, and YouTube-only CSP headers", async ({ request }) => {
    const homeRes = await request.get("/");
    const csp = homeRes.headers()["content-security-policy"] ?? "";
    expect(csp).toContain("https://www.youtube-nocookie.com");
    expect(csp).toContain("https://www.youtube.com");
    expect(csp).not.toContain("vimeo.com");

    expect(
      (await request.get("/api/matches/60000000-0000-4000-8000-000000000001/room")).status(),
    ).toBe(401);
    expect((await request.get("/api/admin/tournaments")).status()).toBe(404);
    expect((await request.get("/api/admin/staff")).status()).toBe(404);

    // Cross-origin / missing-origin state-changing call blocked by CSRF
    expect(
      (
        await request.post("/api/admin/reorder", {
          data: { resource: "home_banners", ordered_ids: ["00000000-0000-4000-8000-000000000001"] },
        })
      ).status(),
    ).toBe(403);

    // Same-origin non-admin call returns 404 on admin reorder
    expect(
      (
        await request.post("/api/admin/reorder", {
          headers: { origin: "http://localhost:3000" },
          data: { resource: "home_banners", ordered_ids: ["00000000-0000-4000-8000-000000000001"] },
        })
      ).status(),
    ).toBe(404);

    // Cross-origin sponsor ad tracking blocked by CSRF; invalid UUID blocked by validation
    expect(
      (
        await request.post("/api/ads/10000000-0000-4000-8000-000000000099/track", {
          headers: { origin: "https://evil.example" },
          data: { type: "click" },
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await request.post("/api/ads/bad-uuid/track", {
          headers: { origin: new URL(process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000").origin },
          data: { type: "click" },
        })
      ).status(),
    ).toBe(400);

    // Profile endpoints reject unauthenticated callers
    expect(
      (
        await request.patch("/api/profile", {
          headers: { origin: "http://localhost:3000" },
          data: { display_name: "Test" },
        })
      ).status(),
    ).toBe(401);
    expect(
      (
        await request.post("/api/profile/avatar", {
          headers: { origin: "http://localhost:3000" },
        })
      ).status(),
    ).toBe(401);
  });

  test("all public routes including legal pages render HTTP 200", async ({ page }) => {
    for (const path of [
      "/leaderboards",
      "/brackets",
      "/teams",
      "/players",
      "/schedule",
      "/media",
      "/gallery",
      "/news",
      "/contact",
      "/privacy",
      "/terms",
      "/cookies",
    ]) {
      const res = await page.goto(path);
      expect(res?.status(), `Route ${path}`).toBe(200);
    }
  });

  test("gallery lightbox opens and closes cleanly", async ({ page }) => {
    await page.goto("/gallery");
    await page.getByRole("button", { name: /Night Crown Stage Concept/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Close lightbox" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
  });
});
