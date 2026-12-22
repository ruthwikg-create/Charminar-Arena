import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { sponsorAdSchema } from "@/lib/validation";
import { isAdWithinSchedule, isStrictlyHttpsUrl } from "@/lib/sponsor-ads";
import { resourceToPermissionArea } from "@/lib/permissions";

vi.mock("@/lib/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/env")>();
  return {
    ...actual,
    isSupabaseConfigured: () => false,
    getServerEnv: () => ({}),
    publicEnv: { ...actual.publicEnv, NEXT_PUBLIC_SITE_URL: "" },
  };
});

import { POST as trackAd } from "@/app/api/ads/[id]/track/route";

describe("Sponsor Ads Security, Validation & Scheduling", () => {
  it("maps sponsor_ads to the content RBAC area", () => {
    expect(resourceToPermissionArea("sponsor_ads")).toBe("content");
  });

  it("allows only strict https:// links on sponsor ads", () => {
    expect(isStrictlyHttpsUrl("https://example.com/offer")).toBe(true);
    expect(isStrictlyHttpsUrl("http://example.com/offer")).toBe(false);
    expect(isStrictlyHttpsUrl("javascript:alert(1)")).toBe(false);
    expect(isStrictlyHttpsUrl("/relative")).toBe(false);

    const ok = sponsorAdSchema.safeParse({
      title: "Hyderabad Gear Sponsor",
      label: "Sponsored",
      link_url: "https://example.com/gear",
      placement: "marquee",
    });
    expect(ok.success).toBe(true);

    const badHttp = sponsorAdSchema.safeParse({
      title: "Insecure Ad",
      label: "Ad",
      link_url: "http://example.com/insecure",
      placement: "marquee",
    });
    expect(badHttp.success).toBe(false);

    const badJs = sponsorAdSchema.safeParse({
      title: "XSS Ad",
      label: "Ad",
      link_url: "javascript:alert(1)",
      placement: "marquee",
    });
    expect(badJs.success).toBe(false);
  });

  it("respects start/end scheduling, active switch, and soft delete", () => {
    const now = new Date("2026-12-22T10:00:00Z").getTime();
    expect(
      isAdWithinSchedule({ is_active: true, deleted_at: null, starts_at: null, ends_at: null }, now),
    ).toBe(true);
    expect(
      isAdWithinSchedule({ is_active: false, deleted_at: null, starts_at: null, ends_at: null }, now),
    ).toBe(false);
    expect(
      isAdWithinSchedule(
        { is_active: true, deleted_at: "2026-12-20T00:00:00Z", starts_at: null, ends_at: null },
        now,
      ),
    ).toBe(false);
    expect(
      isAdWithinSchedule(
        { is_active: true, deleted_at: null, starts_at: "2026-12-25T00:00:00Z", ends_at: null },
        now,
      ),
    ).toBe(false);
    expect(
      isAdWithinSchedule(
        { is_active: true, deleted_at: null, starts_at: null, ends_at: "2026-12-20T00:00:00Z" },
        now,
      ),
    ).toBe(false);
  });

  it("rejects cross-origin, invalid UUID, and bad event types on /api/ads/[id]/track", async () => {
    const validId = "10000000-0000-4000-8000-000000000099";

    const crossOriginReq = new NextRequest(`http://localhost:3001/api/ads/${validId}/track`, {
      method: "POST",
      headers: { origin: "https://evil.example", "content-type": "application/json" },
      body: JSON.stringify({ type: "click" }),
    });
    expect((await trackAd(crossOriginReq, { params: Promise.resolve({ id: validId }) })).status).toBe(403);

    const badIdReq = new NextRequest("http://localhost:3001/api/ads/not-a-uuid/track", {
      method: "POST",
      headers: {
        origin: "http://localhost:3001",
        host: "localhost:3001",
        "content-type": "application/json",
      },
      body: JSON.stringify({ type: "click" }),
    });
    expect((await trackAd(badIdReq, { params: Promise.resolve({ id: "not-a-uuid" }) })).status).toBe(400);

    const badTypeReq = new NextRequest(`http://localhost:3001/api/ads/${validId}/track`, {
      method: "POST",
      headers: {
        origin: "http://localhost:3001",
        host: "localhost:3001",
        "content-type": "application/json",
      },
      body: JSON.stringify({ type: "delete" }),
    });
    expect((await trackAd(badTypeReq, { params: Promise.resolve({ id: validId }) })).status).toBe(400);

    const okReq = new NextRequest(`http://localhost:3001/api/ads/${validId}/track`, {
      method: "POST",
      headers: {
        origin: "http://localhost:3001",
        host: "localhost:3001",
        "content-type": "application/json",
      },
      body: JSON.stringify({ type: "impression" }),
    });
    expect((await trackAd(okReq, { params: Promise.resolve({ id: validId }) })).status).toBe(200);
  });
});
