import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  extractPlayerMeta,
  formatKdRatio,
  mergePlayerMeta,
} from "@/lib/player-meta";
import { resolvePlayerTitle } from "@/lib/titles";

describe("Player profile & admin permission enforcement", () => {
  const PLAYER_ID = "30000000-0000-4000-8000-000000000001";
  const GAME_ID = "10000000-0000-4000-8000-000000000001";
  const PAGE_ID = "50000000-0000-4000-8000-000000000001";

  const dbState = {
    role: "player" as "player" | "sub_admin" | "admin",
    playerRow: {
      id: PLAYER_ID,
      clerk_user_id: "user_test_1",
      handle: "test-player",
      display_name: "Test Player",
      bio: "Hello",
      avatar_url: null,
      signature: null,
      signature_url: null,
      card_theme: "default",
      signature_font: "classic",
      title: "arena-champion",
      primary_game_id: null,
      in_game_name: null,
      in_game_id: null,
      in_game_ids: { bgmi: "5501122334", tags: ["MVP"], wins: 4, play_role: "Scout" },
      instagram_url: null,
      youtube_url: null,
      x_url: null,
      discord_handle: null,
      twitch_url: null,
      kills: 10,
      deaths: 5,
      matches_played: 8,
      role: "player",
      deleted_at: null,
      is_suspended: false,
      is_permanent_ban: false,
      suspended_until: null,
      suspension_reason: null,
    } as Record<string, unknown>,
    lastPatch: null as null | Record<string, unknown>,
  };

  function makeSupabase() {
    const chain = (table: string) => {
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq: () => builder,
        is: () => builder,
        in: () => builder,
        or: () => builder,
        order: () => builder,
        limit: () => builder,
        maybeSingle: async () => {
          if (table === "players") return { data: dbState.playerRow, error: null };
          if (table === "games") return { data: { id: GAME_ID }, error: null };
          if (table === "staff_permissions") {
            return {
              data: {
                clerk_user_id: "user_test_1",
                is_active: true,
                expires_at: null,
                permissions: { content: { edit: true, view: true } }, // intentionally NO settings.edit!
                allowed_tournament_ids: null,
                allowed_game_ids: null,
                notes: "",
                updated_by_clerk_id: "user_admin",
                updated_at: null,
              },
              error: null,
            };
          }
          if (table === "page_content") {
            return {
              data: {
                id: PAGE_ID,
                page_key: "about",
                title: "About",
                updated_at: "2026-12-25T10:00:00.000Z",
              },
              error: null,
            };
          }
          return { data: null, error: null };
        },
        update: (payload: Record<string, unknown>) => {
          if (table === "players") {
            dbState.lastPatch = payload;
            dbState.playerRow = { ...dbState.playerRow, ...payload };
          }
          return builder;
        },
        insert: () => builder,
        single: async () => ({ data: dbState.playerRow, error: null }),
      };
      return builder;
    };
    return {
      from: (table: string) => chain(table),
      rpc: async () => ({
        data: [{ allowed: true, remaining: 99, reset_at: new Date(Date.now() + 60000).toISOString() }],
        error: null,
      }),
    };
  }

  beforeEach(() => {
    vi.resetModules();
    dbState.role = "player";
    dbState.lastPatch = null;
    dbState.playerRow.in_game_ids = { bgmi: "5501122334", tags: ["MVP"], wins: 4, play_role: "Scout" };
    dbState.playerRow.handle = "test-player";
    dbState.playerRow.title = "arena-champion";

    vi.doMock("@/lib/env", async (orig) => {
      const actual = await orig<typeof import("@/lib/env")>();
      return {
        ...actual,
        isClerkServerConfigured: () => true,
        isSupabaseConfigured: () => true,
        getAdminClerkUserIds: () => new Set<string>(),
      };
    });
    vi.doMock("@clerk/nextjs/server", () => ({
      auth: async () => ({ userId: "user_test_1" }),
      currentUser: async () => ({
        id: "user_test_1",
        firstName: "Test",
        lastName: "Player",
        username: "testplayer",
        imageUrl: null,
        primaryEmailAddressId: "e1",
        emailAddresses: [{ id: "e1", emailAddress: "p@example.com" }],
        publicMetadata: dbState.role === "player" ? {} : { role: dbState.role },
        twoFactorEnabled: true,
      }),
      clerkClient: async () => ({}),
    }));
    vi.doMock("@/lib/supabase", () => ({
      getServiceSupabase: () => makeSupabase(),
    }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocks regular players from self-editing stats, tags, wins, role, bans, or title", async () => {
    const { PATCH } = await import("@/app/api/profile/route");
    const forbiddenCases = [
      { kills: 999 },
      { deaths: 0 },
      { matches_played: 500 },
      { wins: 100 },
      { tags: ["Admin", "Legend"] },
      { role: "admin" },
      { in_game_ids: { bgmi: "fake" } },
      { is_suspended: false },
      { title: "charminar-arena-admin" },
    ];

    for (const extra of forbiddenCases) {
      const req = new NextRequest("http://localhost:3000/api/profile", {
        method: "PATCH",
        headers: {
          origin: "http://localhost:3000",
          host: "localhost:3000",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          display_name: "Test Player",
          handle: "test-player",
          ...extra,
        }),
      });
      const res = await PATCH(req);
      expect(res.status, `Expected 403 for ${JSON.stringify(extra)}`).toBe(403);
      expect(dbState.lastPatch).toBeNull();
    }
  });

  it("lets players edit basic profile details while preserving admin tags, wins, and game IDs", async () => {
    const { PATCH } = await import("@/app/api/profile/route");
    const req = new NextRequest("http://localhost:3000/api/profile", {
      method: "PATCH",
      headers: {
        origin: "http://localhost:3000",
        host: "localhost:3000",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        display_name: "Aarav Pro",
        handle: "aarav-pro",
        primary_game_id: GAME_ID,
        play_role: "IGL",
        in_game_name: "AaravIGL",
        in_game_id: "55112233",
        bio: "Shot-caller grinding customs.",
        instagram_url: "https://instagram.com/aaravpro",
      }),
    });

    const res = await PATCH(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { data: Record<string, unknown> };
    expect(json.data.display_name).toBe("Aarav Pro");
    expect(json.data.play_role).toBe("IGL");
    expect(json.data.primary_game_id).toBe(GAME_ID);
    // Admin-only fields in in_game_ids MUST stay untouched
    expect(dbState.lastPatch?.in_game_ids).toEqual({
      bgmi: "5501122334",
      tags: ["MVP"],
      wins: 4,
      play_role: "IGL",
    });
  });

  it("lets admin edit custom title, tags, games played, wins, kills, deaths without losing game IDs", async () => {
    dbState.role = "admin";
    const { PATCH } = await import("@/app/api/admin/[resource]/[id]/route");
    const req = new NextRequest(`http://localhost:3000/api/admin/players/${PLAYER_ID}`, {
      method: "PATCH",
      headers: {
        origin: "http://localhost:3000",
        host: "localhost:3000",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title: "MVP Season 1",
        tags: ["Clutch King", "S1 Veteran"],
        matches_played: 40,
        wins: 12,
        kills: 150,
        deaths: 50,
        play_role: "Sniper",
      }),
    });

    const res = await PATCH(req, { params: Promise.resolve({ resource: "players", id: PLAYER_ID }) });
    expect(res.status).toBe(200);
    const json = (await res.json()) as { data: Record<string, unknown> };
    expect(json.data.title).toBe("MVP Season 1");
    expect(json.data.tags).toEqual(["Clutch King", "S1 Veteran"]);
    expect(json.data.wins).toBe(12);
    expect(json.data.matches_played).toBe(40);
    expect(json.data.kills).toBe(150);
    expect(json.data.deaths).toBe(50);
    expect(json.data.play_role).toBe("Sniper");
    expect((dbState.lastPatch?.in_game_ids as Record<string, unknown>)?.bgmi).toBe("5501122334");
  });

  it("blocks sub-admin without settings.edit from overwriting security_settings or site_branding via page_key swap", async () => {
    dbState.role = "sub_admin";
    const { PATCH } = await import("@/app/api/admin/[resource]/[id]/route");

    for (const targetKey of ["security_settings", "site_settings", "site_branding"]) {
      const req = new NextRequest(`http://localhost:3000/api/admin/page_content/${PAGE_ID}`, {
        method: "PATCH",
        headers: {
          origin: "http://localhost:3000",
          host: "localhost:3000",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ page_key: targetKey, title: "Tampered" }),
      });
      const res = await PATCH(req, { params: Promise.resolve({ resource: "page_content", id: PAGE_ID }) });
      expect(res.status, `Expected 403 for page_key=${targetKey}`).toBe(403);
    }
  });

  it("handles K/D formatting, metadata helpers, and custom titles", () => {
    expect(formatKdRatio(0, 0)).toBe("—");
    expect(formatKdRatio(7, 0)).toBe("∞");
    expect(formatKdRatio(15, 6)).toBe("2.50");
    expect(resolvePlayerTitle("charminar-arena-admin")?.label).toBe("Charminar Arena Admin");
    expect(resolvePlayerTitle("Top Fragger")?.label).toBe("Top Fragger");
    expect(resolvePlayerTitle("   ")).toBeNull();
    const merged = mergePlayerMeta({ bgmi: "123" }, { play_role: "Rusher", tags: ["VIP", "vip", "Pro"], wins: 5.9 });
    expect(merged).toEqual({ bgmi: "123", play_role: "Rusher", tags: ["VIP", "Pro"], wins: 5 });
    expect(extractPlayerMeta(merged)).toEqual({ play_role: "Rusher", tags: ["VIP", "Pro"], wins: 5 });
  });
});
