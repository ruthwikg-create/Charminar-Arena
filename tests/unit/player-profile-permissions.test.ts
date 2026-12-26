import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  CHARMINAR_GOLD_HEX,
  extractPlayerMeta,
  formatKdRatio,
  mergePlayerMeta,
} from "@/lib/player-meta";
import { resolvePlayerTitle } from "@/lib/titles";

describe("Player profile & admin permission enforcement", () => {
  const PLAYER_ID = "30000000-0000-4000-8000-000000000001";
  const GAME_ID = "10000000-0000-4000-8000-000000000001";
  const PAGE_ID = "50000000-0000-4000-8000-000000000001";
  const REQ_ID = "70000000-0000-4000-8000-000000000001";

  const dbState = {
    role: "player" as "player" | "sub_admin" | "admin",
    playerRow: {} as Record<string, unknown>,
    contactRow: null as null | Record<string, unknown>,
    lastPatch: null as null | Record<string, unknown>,
    lastInsert: null as null | { table: string; payload: Record<string, unknown> },
  };

  function resetPlayerRow() {
    dbState.playerRow = {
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
      email_private: "p@example.com",
      kills: 10,
      deaths: 5,
      matches_played: 8,
      role: "player",
      deleted_at: null,
      is_suspended: false,
      is_permanent_ban: false,
      suspended_until: null,
      suspension_reason: null,
    };
  }

  function makeSupabase() {
    const chain = (table: string) => {
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq: () => builder,
        is: () => builder,
        in: () => builder,
        or: () => builder,
        ilike: () => builder,
        order: () => builder,
        limit: () => builder,
        maybeSingle: async () => {
          if (table === "players") return { data: dbState.playerRow, error: null };
          if (table === "games") return { data: { id: GAME_ID }, error: null };
          if (table === "contact_messages") return { data: dbState.contactRow, error: null };
          if (table === "staff_permissions") {
            return {
              data: {
                clerk_user_id: "user_test_1",
                is_active: true,
                expires_at: null,
                permissions: { content: { edit: true, view: true } },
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
          } else if (table === "contact_messages" && dbState.contactRow) {
            dbState.contactRow = { ...dbState.contactRow, ...payload };
          }
          return builder;
        },
        insert: (payload: Record<string, unknown>) => {
          if (table === "contact_messages") {
            dbState.lastInsert = { table, payload };
            dbState.contactRow = {
              id: REQ_ID,
              created_at: new Date().toISOString(),
              ...payload,
            };
          }
          return builder;
        },
        single: async () => {
          if (table === "contact_messages") return { data: dbState.contactRow, error: null };
          return { data: dbState.playerRow, error: null };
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
    dbState.lastPatch = null;
    dbState.lastInsert = null;
    dbState.contactRow = null;
    resetPlayerRow();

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

  it("blocks regular players from self-editing stats, tags, wins, counters, role, bans, or title", async () => {
    const { PATCH } = await import("@/app/api/profile/route");
    const forbiddenCases = [
      { kills: 999 },
      { deaths: 0 },
      { matches_played: 500 },
      { wins: 100 },
      { tags: ["Admin", "Legend"] },
      { role: "admin" },
      { in_game_ids: { bgmi: "fake" } },
      { name_changes_used: 0 },
      { handle_changes_used: 0 },
      { in_game_id_changes_used: 0 },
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

  it("allows 1 free name, handle, and existing in_game_id change then locks further edits", async () => {
    const { PATCH } = await import("@/app/api/profile/route");
    const postPatch = (body: Record<string, unknown>) =>
      PATCH(
        new NextRequest("http://localhost:3000/api/profile", {
          method: "PATCH",
          headers: {
            origin: "http://localhost:3000",
            host: "localhost:3000",
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }),
      );

    // 1st time: change name, handle, role, game, and set in_game_id for the first time (doesn't lock ID yet)
    const first = await postPatch({
      display_name: "Aarav Pro",
      handle: "aarav-pro",
      primary_game_id: GAME_ID,
      play_role: "IGL",
      in_game_name: "AaravIGL",
      in_game_id: "55112233",
      bio: "Shot-caller grinding customs.",
      instagram_url: "https://instagram.com/aaravpro",
    });
    expect(first.status).toBe(200);
    const firstJson = (await first.json()) as { data: Record<string, unknown> };
    expect(firstJson.data.name_changes_used).toBe(1);
    expect(firstJson.data.handle_changes_used).toBe(1);
    expect(firstJson.data.in_game_id_changes_used).toBe(0);
    expect((dbState.lastPatch?.in_game_ids as Record<string, unknown>)?.bgmi).toBe("5501122334");
    expect((dbState.lastPatch?.in_game_ids as Record<string, unknown>)?.tags).toEqual(["MVP"]);

    // 2nd name change -> blocked with 403!
    const secondName = await postPatch({
      display_name: "Another Name",
      handle: "aarav-pro",
    });
    expect(secondName.status).toBe(403);

    // 2nd handle change -> blocked with 403!
    const secondHandle = await postPatch({
      display_name: "Aarav Pro",
      handle: "other-handle",
    });
    expect(secondHandle.status).toBe(403);

    // Changing existing in_game_id once -> succeeds & increments counter to 1
    const changeIdOnce = await postPatch({
      display_name: "Aarav Pro",
      handle: "aarav-pro",
      in_game_id: "99887766",
    });
    expect(changeIdOnce.status).toBe(200);
    const changeIdJson = (await changeIdOnce.json()) as { data: Record<string, unknown> };
    expect(changeIdJson.data.in_game_id_changes_used).toBe(1);

    // Changing existing in_game_id a 2nd time -> blocked with 403!
    const changeIdTwice = await postPatch({
      display_name: "Aarav Pro",
      handle: "aarav-pro",
      in_game_id: "12345678",
    });
    expect(changeIdTwice.status).toBe(403);
  });

  it("lets players submit a change request and lets admin approve & apply it live", async () => {
    const { POST: submitReq } = await import("@/app/api/profile/change-request/route");
    const req = new NextRequest("http://localhost:3000/api/profile/change-request", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        host: "localhost:3000",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        field: "display_name",
        requested_value: "Aarav Official",
        reason: "Updated tournament roster name",
      }),
    });
    const submitRes = await submitReq(req);
    expect(submitRes.status).toBe(201);
    expect(dbState.lastInsert?.table).toBe("contact_messages");
    expect(String(dbState.lastInsert?.payload.subject)).toContain("[Change Request]");

    // Now switch to Admin and approve & apply
    dbState.role = "admin";
    const { POST: adminAction } = await import("@/app/api/admin/change-requests/route");
    const approveRes = await adminAction(
      new NextRequest("http://localhost:3000/api/admin/change-requests", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          host: "localhost:3000",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: REQ_ID, action: "approve" }),
      }),
    );
    expect(approveRes.status).toBe(200);
    expect(dbState.playerRow.display_name).toBe("Aarav Official");
    expect(dbState.contactRow?.status).toBe("replied");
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

  it("blocks sub-admin without settings.edit from overwriting security_settings or site-branding", async () => {
    dbState.role = "sub_admin";
    const { PATCH } = await import("@/app/api/admin/[resource]/[id]/route");

    for (const targetKey of ["security_settings", "site_settings", "site_branding", "site-branding"]) {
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

  it("handles K/D formatting, metadata helpers, custom titles, and Charminar gold default", () => {
    expect(CHARMINAR_GOLD_HEX).toBe("#f0a02c");
    expect(formatKdRatio(0, 0)).toBe("—");
    expect(formatKdRatio(7, 0)).toBe("∞");
    expect(formatKdRatio(15, 6)).toBe("2.50");
    expect(resolvePlayerTitle("charminar-arena-admin")?.label).toBe("Charminar Arena Admin");
    expect(resolvePlayerTitle("Top Fragger")?.label).toBe("Top Fragger");
    expect(resolvePlayerTitle("   ")).toBeNull();
    const merged = mergePlayerMeta(
      { bgmi: "123" },
      { play_role: "Rusher", tags: ["VIP", "vip", "Pro"], wins: 5.9, name_changes_used: 1 },
    );
    expect(merged).toEqual({
      bgmi: "123",
      play_role: "Rusher",
      tags: ["VIP", "Pro"],
      wins: 5,
      name_changes_used: 1,
    });
    expect(extractPlayerMeta(merged)).toEqual({
      play_role: "Rusher",
      tags: ["VIP", "Pro"],
      wins: 5,
      name_changes_used: 1,
      handle_changes_used: 0,
      in_game_id_changes_used: 0,
    });
  });
});
