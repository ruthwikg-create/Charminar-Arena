import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  DEFAULT_PLAYER_CARD_CONFIG,
  extractPlayerCard,
  mergePlayerCard,
  playerCardConfigSchema,
  resolvePlayerCard,
} from "@/lib/player-card";

describe("Official Player Card schema, privacy, and API routes", () => {
  const PLAYER_ID = "30000000-0000-4000-8000-000000000010";
  const TEAM_ID = "40000000-0000-4000-8000-000000000010";

  const dbState = {
    role: "player" as "player" | "sub_admin" | "admin",
    playerRow: {} as Record<string, unknown>,
    memberships: [] as Array<Record<string, unknown>>,
    lastUpdate: null as null | Record<string, unknown>,
  };

  function resetState() {
    dbState.playerRow = {
      id: PLAYER_ID,
      handle: "u69-fender",
      display_name: "U69 Fender",
      avatar_url: "https://example.supabase.co/storage/v1/object/public/arena-media/players/p1.png",
      in_game_name: "Fender!",
      in_game_id: "5512345678",
      in_game_ids: {
        bgmi: "5512345678",
        play_role: "IGL",
        tags: ["MVP"],
        wins: 14,
      },
      kills: 42,
      deaths: 12,
      matches_played: 25,
      instagram_url: "https://instagram.com/u69fender",
      x_url: null,
      discord_handle: "fender69",
      deleted_at: null,
    };
    dbState.memberships = [
      {
        role: "captain",
        player_id: PLAYER_ID,
        team_id: TEAM_ID,
        team: {
          id: TEAM_ID,
          name: "Unit 69",
          tag: "U69",
          logo_url: "https://example.supabase.co/storage/v1/object/public/arena-media/logos/u69.png",
          deleted_at: null,
        },
      },
    ];
    dbState.lastUpdate = null;
  }

  function makeSupabase() {
    const chain = (table: string) => {
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq: () => builder,
        is: () => builder,
        order: () => builder,
        limit: () => builder,
        maybeSingle: async () => {
          if (table === "players") return { data: dbState.playerRow, error: null };
          return { data: null, error: null };
        },
        update: (payload: Record<string, unknown>) => {
          if (table === "players") {
            dbState.lastUpdate = payload;
            dbState.playerRow = { ...dbState.playerRow, ...payload };
          }
          return builder;
        },
        insert: () => builder,
        then: (resolve: (val: unknown) => void) => {
          if (table === "team_members") {
            resolve({ data: dbState.memberships, error: null });
          } else if (table === "players") {
            resolve({ data: [dbState.playerRow], error: null });
          } else {
            resolve({ data: [], error: null });
          }
        },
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
    resetState();

    vi.doMock("@/lib/env", async (orig) => {
      const actual = await orig<typeof import("@/lib/env")>();
      return {
        ...actual,
        publicEnv: {
          ...actual.publicEnv,
          NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        },
        isClerkServerConfigured: () => true,
        isSupabaseConfigured: () => true,
        getAdminClerkUserIds: () => new Set<string>(),
      };
    });
    vi.doMock("@clerk/nextjs/server", () => ({
      auth: async () => ({ userId: "user_test_card" }),
      currentUser: async () => ({
        id: "user_test_card",
        firstName: "Fender",
        lastName: "Admin",
        username: "fender",
        imageUrl: null,
        primaryEmailAddressId: "e1",
        emailAddresses: [{ id: "e1", emailAddress: "f@example.com" }],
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

  it("merges and extracts player_card while preserving game IDs and player meta", () => {
    const custom = {
      ...DEFAULT_PLAYER_CARD_CONFIG,
      frontFont: "antonio" as const,
      front: {
        ...DEFAULT_PLAYER_CARD_CONFIG.front,
        teamNameText: "UNIT 69",
        footerNameText: "U69 FENDER!",
      },
      back: {
        ...DEFAULT_PLAYER_CARD_CONFIG.back,
        headerLabel: "PRO CARD",
        infoRows: [{ label: "ROLE", value: "TEAM CAPTAIN" }],
        stats: [{ label: "MVPS", value: "12" }],
      },
    };

    const merged = mergePlayerCard(
      { bgmi: "5512345678", play_role: "IGL", tags: ["MVP"], wins: 14, name_changes_used: 1 },
      custom,
    );

    expect(merged.bgmi).toBe("5512345678");
    expect(merged.play_role).toBe("IGL");
    expect(merged.tags).toEqual(["MVP"]);
    expect(merged.wins).toBe(14);
    expect(merged.name_changes_used).toBe(1);

    const extracted = extractPlayerCard(merged);
    expect(extracted?.frontFont).toBe("antonio");
    expect(extracted?.front.teamNameText).toBe("UNIT 69");
    expect(extracted?.back.headerLabel).toBe("PRO CARD");

    const cleared = mergePlayerCard(merged, null);
    expect(cleared.player_card).toBeUndefined();
    expect(cleared.bgmi).toBe("5512345678");
  });

  it("resolves live team logo, name, role, IGN ID, social, K/D, and wins defaults", () => {
    const resolved = resolvePlayerCard({
      player: {
        id: PLAYER_ID,
        handle: "u69-fender",
        display_name: "Fender",
        avatar_url: "/img/fender.png",
        in_game_name: "Fender!",
        in_game_id: "5512345678",
        play_role: "IGL",
        kills: 42,
        deaths: 12,
        wins: 14,
        instagram_url: "https://instagram.com/u69fender",
        x_url: null,
        discord_handle: null,
      },
      team: {
        id: TEAM_ID,
        name: "Unit 69",
        tag: "U69",
        logo_url: "/logos/u69.png",
      },
      teamRole: "captain",
      config: null,
    });

    expect(resolved.enabled).toBe(true);
    expect(resolved.frontFont).toBe("big-shoulders");
    expect(resolved.backFont).toBe("montserrat");
    expect(resolved.front.teamLogoUrl).toBe("/logos/u69.png");
    expect(resolved.front.teamNameText).toBe("UNIT 69");
    expect(resolved.front.footerNameText).toBe("U69 FENDER!");
    expect(resolved.front.portraitUrl).toBe("/img/fender.png");
    expect(resolved.back.teamLogoUrl).toBe("/logos/u69.png");
    expect(resolved.back.playerNameText).toBe("U69 FENDER");
    expect(resolved.back.infoRows.find((r) => r.label === "ROLE")?.value).toBe("TEAM CAPTAIN");
    expect(resolved.back.infoRows.find((r) => r.label === "IGN ID")?.value).toBe("5512345678");
    expect(resolved.back.infoRows.find((r) => r.label === "SOCIAL")?.value).toBe("@u69fender");
    expect(resolved.back.infoRows.find((r) => r.label === "TEAM")?.value).toBe("UNIT 69");
    expect(resolved.back.stats.find((s) => s.label === "K/D RATIO")?.value).toBe("3.50");
    expect(resolved.back.stats.find((s) => s.label === "WINS")?.value).toBe("14");
  });

  it("blocks unsafe URLs and colors in playerCardConfigSchema", () => {
    const bad = playerCardConfigSchema.safeParse({
      ...DEFAULT_PLAYER_CARD_CONFIG,
      front: {
        ...DEFAULT_PLAYER_CARD_CONFIG.front,
        portraitUrl: "javascript:alert(1)",
      },
    });
    expect(bad.success).toBe(false);
  });

  it("blocks regular players from modifying player_card via /api/profile", async () => {
    const { PATCH } = await import("@/app/api/profile/route");
    const req = new NextRequest("http://localhost:3000/api/profile", {
      method: "PATCH",
      headers: {
        origin: "http://localhost:3000",
        host: "localhost:3000",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        display_name: "U69 Fender",
        handle: "u69-fender",
        player_card: { enabled: true },
      }),
    });
    const res = await PATCH(req);
    expect(res.status).toBe(403);
  });

  it("blocks regular players from admin player-cards API and lets admin save card edits", async () => {
    const { PATCH } = await import("@/app/api/admin/player-cards/[id]/route");
    const makeReq = (body: unknown) =>
      new NextRequest(`http://localhost:3000/api/admin/player-cards/${PLAYER_ID}`, {
        method: "PATCH",
        headers: {
          origin: "http://localhost:3000",
          host: "localhost:3000",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

    const denied = await PATCH(makeReq({ config: DEFAULT_PLAYER_CARD_CONFIG }), {
      params: Promise.resolve({ id: PLAYER_ID }),
    });
    // authorizeAdminApi returns 404 stealth Not Found to non-staff callers
    expect([403, 404]).toContain(denied.status);
    expect((dbState.playerRow.in_game_ids as Record<string, unknown>)?.player_card).toBeUndefined();
    const afterUpdate = dbState.lastUpdate as Record<string, unknown> | null;
    expect(afterUpdate?.in_game_ids).toBeUndefined();

    dbState.role = "admin";
    const updatedCfg = {
      ...DEFAULT_PLAYER_CARD_CONFIG,
      front: {
        ...DEFAULT_PLAYER_CARD_CONFIG.front,
        teamNameText: "CUSTOM SQUAD",
      },
      back: {
        ...DEFAULT_PLAYER_CARD_CONFIG.back,
        stats: [
          { label: "AGE", value: "21" },
          { label: "K/D RATIO", value: "4.20" },
        ],
      },
    };
    const okRes = await PATCH(makeReq({ config: updatedCfg }), {
      params: Promise.resolve({ id: PLAYER_ID }),
    });
    expect(okRes.status).toBe(200);
    const json = (await okRes.json()) as {
      data: { resolved: { front: { teamNameText: string }; back: { stats: Array<{ label: string; value: string }> } } };
    };
    expect(json.data.resolved.front.teamNameText).toBe("CUSTOM SQUAD");
    expect(json.data.resolved.back.stats[0]).toEqual({ label: "AGE", value: "21" });
    expect((dbState.lastUpdate?.in_game_ids as Record<string, unknown>)?.bgmi).toBe("5512345678");
  });

  it("blocks SSRF / non-Supabase URLs on /api/player-card/image proxy", async () => {
    const { GET } = await import("@/app/api/player-card/image/route");
    const badUrls = [
      "https://evil.example.com/storage/v1/object/public/arena-media/x.png",
      "http://example.supabase.co/storage/v1/object/public/arena-media/x.png",
      "https://example.supabase.co/other-bucket/x.png",
      "http://169.254.169.254/latest/meta-data/",
    ];
    for (const u of badUrls) {
      const req = new NextRequest(
        `http://localhost:3000/api/player-card/image?url=${encodeURIComponent(u)}`,
      );
      const res = await GET(req);
      expect(res.status, `Expected 400 for ${u}`).toBe(400);
    }
  });
});
