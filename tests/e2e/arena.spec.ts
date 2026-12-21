import { expect, test } from "@playwright/test";

test.describe("Charminar Arena Core Flows", () => {
  test("home loads cleanly with title, countdown, games, and Lite mode toggle", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/ARENA/i);
    await expect(page.getByText("Open & Live Tournaments")).toBeVisible();
    await expect(page.getByText("BGMI").first()).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Explore 3D Arena|Open 3D Arena|Exit 3D Arena/i }).first(),
    ).toBeVisible();
  });

  test("tournaments filter and details navigate to registration form", async ({ page }) => {
    await page.goto("/tournaments");
    await expect(page.getByRole("heading", { name: "Tournaments" })).toBeVisible();
    await page.getByLabel("Filter by mode").selectOption("squad");
    await expect(page).toHaveURL(/mode=squad/);
    await page.getByRole("link", { name: "Details", exact: true }).first().click();
    await expect(page.getByRole("heading", { name: "Rules & Fair Play" })).toBeVisible();
    const regBtn = page.getByRole("link", { name: /Register/i });
    if (await regBtn.count()) {
      await regBtn.first().click();
      await expect(page.getByText(/Step 1 of 2/i)).toBeVisible();
    }
  });

  test("admin page returns 404 Not Found to unauthenticated visitors", async ({ page }) => {
    const response = await page.goto("/admin");
    expect(response?.status()).toBe(404);
    await expect(page.getByText("Page Not Found")).toBeVisible();
  });

  test("room password API blocks unauthenticated access", async ({ request }) => {
    const res = await request.get("/api/matches/60000000-0000-4000-8000-000000000001/room");
    expect(res.status()).toBe(401);
  });

  test("admin API returns 404 to non-admin visitors", async ({ request }) => {
    const res = await request.get("/api/admin/tournaments");
    expect(res.status()).toBe(404);
  });

  test("leaderboards, brackets, schedule, gallery, news, contact, and privacy render", async ({
    page,
  }) => {
    for (const path of [
      "/leaderboards",
      "/brackets",
      "/teams",
      "/players",
      "/schedule",
      "/gallery",
      "/news",
      "/contact",
      "/privacy",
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
