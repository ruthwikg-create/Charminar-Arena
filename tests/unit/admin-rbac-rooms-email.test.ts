import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  buildDefaultSubAdminPermissions,
  buildFullPermissionsMatrix,
  evaluateSubAdminPermission,
  isStaffConfigCurrentlyActive,
  resourceToPermissionArea,
  sanitizePermissionMatrix,
  type StaffPermissionsConfig,
} from "@/lib/permissions";
import { evaluateSuspensionState } from "@/lib/suspensions";
import { isRoomReleasedNow } from "@/lib/room-access";
import { formatDbError } from "@/lib/db-errors";
import {
  escapeEmailHtml,
  renderRoomEmailHtml,
  renderRegistrationEmailHtml,
  renderScheduleChangeEmailHtml,
  renderSuspensionEmailHtml,
  renderTournamentNoticeEmailHtml,
} from "@/lib/email";
import { sanitizeCsvCell } from "@/lib/utils";
import { redactSecrets } from "@/lib/auth";
import {
  gameSchema,
  homeBannerSchema,
  homeSectionSchema,
  legalPageSchema,
  matchSchema,
  mediaVideoSchema,
  newsSchema,
  pageContentSchema,
  partnerSchema,
  playerAdminSchema,
  pointsRuleSchema,
  roomReleaseSchema,
  scoreSchema,
  seasonSchema,
  seasonStandingSchema,
  siteNavSchema,
  socialLinkSchema,
  socialPostSchema,
  teamSchema,
  toPatchSchema,
  tournamentSchema,
} from "@/lib/validation";

describe("Step 1 — Save bug root cause fixes (Zod patch schemas + null handling + DB errors)", () => {
  it("PATCH schemas NEVER inject default values for omitted fields", () => {
    const newsPatch = toPatchSchema(newsSchema).parse({ is_visible: false });
    expect(newsPatch).toEqual({ is_visible: false });
    expect("published" in newsPatch).toBe(false);
    expect("publish_status" in newsPatch).toBe(false);

    const tournPatch = toPatchSchema(tournamentSchema).parse({ title: "Updated Cup" });
    expect(tournPatch).toEqual({ title: "Updated Cup" });
    expect("is_featured" in tournPatch).toBe(false);
    expect("series_name" in tournPatch).toBe(false);
    expect("sort_order" in tournPatch).toBe(false);

    const bannerPatch = toPatchSchema(homeBannerSchema).parse({ is_visible: false });
    expect(bannerPatch).toEqual({ is_visible: false });
    expect("publish_status" in bannerPatch).toBe(false);
  });

  it("scores accept null notes (DB default) and ALL editable resource schemas validate valid payloads", () => {
    const u = "10000000-0000-4000-8000-000000000001";
    expect(toPatchSchema(scoreSchema).safeParse({ notes: null, kills: 7 }).success).toBe(true);

    const sampleCreates: Array<[string, ReturnType<typeof toPatchSchema> | typeof gameSchema, Record<string, unknown>]> = [
      ["games", gameSchema, { slug: "bgmi", name: "BGMI", short_name: "BGMI", minaret_index: 0, accent_color: "#12A594", modes: ["squad"] }],
      ["tournaments", tournamentSchema, { slug: "cup-1", title: "Cup One", game_id: u, mode: "squad", status: "draft", format: "battle_royale", venue_area: "Hyderabad", max_slots: 16, starts_at: "2026-12-30T14:00:00.000Z" }],
      ["matches", matchSchema, { tournament_id: u, title: "Lobby 1", starts_at: "2026-12-30T14:00:00.000Z" }],
      ["scores", scoreSchema, { tournament_id: u, match_id: u, team_id: u, placement: 1, kills: 5, notes: null }],
      ["points_rules", pointsRuleSchema, { name: "Default", placement_points: { "1": 10 }, kill_points: 1, tie_break_order: ["total_points"] }],
      ["teams", teamSchema, { slug: "ronin", name: "Deccan Ronin", tag: "DRN" }],
      ["players", playerAdminSchema, { handle: "ace-hyd", display_name: "Ace HYD", email_private: "ace@example.com", bio: null }],
      ["news", newsSchema, { slug: "launch", title: "Launch Day", body_md: "We are live." }],
      ["page_content", pageContentSchema, { page_key: "contact", title: "Contact", body: { email: "ops@example.com" } }],
      ["seasons", seasonSchema, { slug: "s1", name: "Season 1" }],
      ["home_banners", homeBannerSchema, { headline: "Welcome", image_url: "/art/hero.jpg" }],
      ["home_sections", homeSectionSchema, { section_key: "partners", title: "Partners" }],
      ["partners", partnerSchema, { name: "Sponsor A" }],
      ["season_standings", seasonStandingSchema, { team_name: "Deccan Ronin" }],
      ["media_videos", mediaVideoSchema, { title: "Finals VOD", youtube_url: "https://youtu.be/aqz-KE-bpKQ" }],
      ["social_links", socialLinkSchema, { platform: "youtube", label: "YT", url: "https://youtube.com/@test" }],
      ["social_posts", socialPostSchema, { platform: "x", author_handle: "@arena", caption: "Match live!", post_url: "https://x.com/arena/status/1" }],
      ["site_navigation", siteNavSchema, { location: "header", label: "Home", href: "/" }],
      ["legal_pages", legalPageSchema, { slug: "privacy", title: "Privacy Policy", body_md: "Privacy content." }],
    ];

    for (const [name, schema, sample] of sampleCreates) {
      const res = schema.safeParse(sample);
      expect(res.success, `Schema failed for ${name}`).toBe(true);
    }
  });

  it("formatDbError explains unmigrated tables/columns clearly without leaking SQL", () => {
    const missingTbl = formatDbError({ code: "PGRST205", message: "missing" }, "home_banners");
    expect(missingTbl.status).toBe(503);
    expect(missingTbl.message).toContain("0003_esports_portal.sql");

    const missingCol = formatDbError(
      { code: "PGRST204", message: "Could not find the 'is_featured' column of 'tournaments'" },
      "tournaments",
    );
    expect(missingCol.status).toBe(503);
    expect(missingCol.message).toContain("is_featured");

    const immut = formatDbError({ code: "P0001", message: "AUDIT_LOG_IMMUTABLE" }, "audit_logs");
    expect(immut.status).toBe(403);
  });
});

describe("Step 2 — Room release scheduling, encryption redaction, and access helpers", () => {
  it("locks rooms when release flag is false OR scheduled release_at is in the future", () => {
    const now = new Date("2026-12-22T12:00:00Z");
    expect(isRoomReleasedNow({ roomReleased: false, releaseAt: null, now })).toBe(false);
    expect(
      isRoomReleasedNow({ roomReleased: true, releaseAt: "2026-12-22T12:30:00Z", now }),
    ).toBe(false);
    expect(
      isRoomReleasedNow({ roomReleased: true, releaseAt: "2026-12-22T11:59:00Z", now }),
    ).toBe(true);
    expect(isRoomReleasedNow({ roomReleased: true, releaseAt: null, now })).toBe(true);
  });

  it("redacts room_id and room_password from audit log payloads", () => {
    const cleaned = redactSecrets({
      room_id: "123456",
      room_password: "super-secret-password",
      nested: { room_password_encrypted: "v1:abc", safe: "ok" },
    });
    expect(cleaned.room_id).toBe("[REDACTED]");
    expect(cleaned.room_password).toBe("[REDACTED]");
    expect((cleaned.nested as Record<string, unknown>).room_password_encrypted).toBe("[REDACTED]");
    expect((cleaned.nested as Record<string, unknown>).safe).toBe("ok");
  });

  it("supports both include_credentials and login_to_view email delivery modes", () => {
    const parsed = roomReleaseSchema.parse({
      room_id: "ROOM-99",
      room_password: "PASS-99",
      delivery_mode: "login_to_view",
    });
    expect(parsed.delivery_mode).toBe("login_to_view");
  });
});

describe("Step 3 — Email HTML escaping, forwarding warning & login-to-view templates", () => {
  it("escapes HTML/script XSS payloads in every email template", () => {
    const xss = `<script>alert("xss")</script> & 'bad'`;
    expect(escapeEmailHtml(xss)).not.toContain("<script>");

    const roomHtml = renderRoomEmailHtml({
      recipientName: xss,
      teamName: xss,
      gameName: "BGMI",
      tournamentTitle: xss,
      matchTitle: "Finals",
      stage: "Final",
      startsAtIST: "22 Dec 2026 IST",
      rulesReminder: xss,
      deliveryMode: "include_credentials",
      roomId: "12345",
      roomPassword: `PW<b>1</b>`,
      siteUrl: "https://arena.example",
    });
    expect(roomHtml).not.toContain("<script>");
    expect(roomHtml).not.toContain("<b>1</b>");
    expect(roomHtml).toContain("DO NOT SHARE");
    expect(roomHtml).toContain("forwarded");

    const loginOnlyHtml = renderRoomEmailHtml({
      recipientName: "Ravi",
      teamName: "Ronin",
      gameName: "BGMI",
      tournamentTitle: "Cup",
      matchTitle: "Finals",
      stage: "Final",
      startsAtIST: "22 Dec 2026 IST",
      deliveryMode: "login_to_view",
      roomId: "SECRET-ID-SHOULD-NOT-APPEAR",
      roomPassword: "SECRET-PW-SHOULD-NOT-APPEAR",
      siteUrl: "https://arena.example",
    });
    expect(loginOnlyHtml).not.toContain("SECRET-ID-SHOULD-NOT-APPEAR");
    expect(loginOnlyHtml).not.toContain("SECRET-PW-SHOULD-NOT-APPEAR");
    expect(loginOnlyHtml).toContain("/my-matches");

    expect(renderRegistrationEmailHtml({ teamName: xss, tournamentTitle: "Cup", status: "rejected", reviewNote: xss })).not.toContain("<script>");
    expect(renderScheduleChangeEmailHtml({ tournamentTitle: "Cup", matchTitle: xss, newTimeIST: "8 PM IST", reason: xss })).not.toContain("<script>");
    expect(renderSuspensionEmailHtml({ displayName: xss, reason: xss, isPermanent: false, untilIST: "25 Dec" })).not.toContain("<script>");
    expect(renderTournamentNoticeEmailHtml({ tournamentTitle: xss, kind: "cancelled", message: xss })).not.toContain("<script>");
  });
});

describe("Step 4 — Suspensions auto-unsuspend & CSV formula neutralization", () => {
  it("auto-expires timed suspensions and keeps permanent bans active", () => {
    const now = new Date("2026-12-22T12:00:00Z");
    const expired = evaluateSuspensionState(
      { is_suspended: true, is_permanent_ban: false, suspended_until: "2026-12-22T11:00:00Z", suspension_reason: "AFK" },
      now,
    );
    expect(expired.active).toBe(false);
    expect(expired.expired).toBe(true);

    const active = evaluateSuspensionState(
      { is_suspended: true, is_permanent_ban: false, suspended_until: "2026-12-23T11:00:00Z", suspension_reason: "Toxicity" },
      now,
    );
    expect(active.active).toBe(true);

    const perm = evaluateSuspensionState(
      { is_suspended: true, is_permanent_ban: true, suspended_until: null, suspension_reason: "Hacking" },
      now,
    );
    expect(perm.active).toBe(true);
    expect(perm.isPermanent).toBe(true);
  });

  it("neutralizes spreadsheet formula injection in CSV exports", () => {
    expect(sanitizeCsvCell(`=cmd|'/C calc'!A0`)).toBe(`'=cmd|'/C calc'!A0`);
    expect(sanitizeCsvCell(`+SUM(A1:A2)`)).toBe(`'+SUM(A1:A2)`);
    expect(sanitizeCsvCell(`@risk`)).toBe(`'@risk`);
    expect(sanitizeCsvCell(`Normal Team`)).toBe(`Normal Team`);
  });
});

describe("Step 5 — Sub-admin granular switches, kill switch, expiry & scope", () => {
  const baseConfig: StaffPermissionsConfig = {
    clerk_user_id: "user_sub1",
    is_active: true,
    expires_at: "2027-01-01T00:00:00Z",
    permissions: {
      tournaments: { view: true, edit: true },
      rooms: { view: false, manage_rooms: false },
    },
    allowed_tournament_ids: ["10000000-0000-4000-8000-000000000099"],
    allowed_game_ids: ["20000000-0000-4000-8000-000000000001"],
    notes: "",
    updated_by_clerk_id: "user_admin",
    updated_at: null,
  };

  it("allows only explicitly enabled area/action within tournament/game scope", () => {
    const now = new Date("2026-12-22T12:00:00Z");
    expect(
      evaluateSubAdminPermission({
        config: baseConfig,
        area: "tournaments",
        action: "edit",
        tournamentId: "10000000-0000-4000-8000-000000000099",
        gameId: "20000000-0000-4000-8000-000000000001",
        now,
      }).allowed,
    ).toBe(true);

    // Wrong tournament
    expect(
      evaluateSubAdminPermission({
        config: baseConfig,
        area: "tournaments",
        action: "edit",
        tournamentId: "99999999-0000-4000-8000-000000000001",
        now,
      }).allowed,
    ).toBe(false);

    // Room permission OFF
    expect(
      evaluateSubAdminPermission({
        config: baseConfig,
        area: "rooms",
        action: "manage_rooms",
        now,
      }).allowed,
    ).toBe(false);

    // Instant kill switch
    expect(
      isStaffConfigCurrentlyActive({ is_active: false, expires_at: "2027-01-01T00:00:00Z" }, now),
    ).toBe(false);

    // Expired sub-admin
    expect(
      isStaffConfigCurrentlyActive({ is_active: true, expires_at: "2026-12-20T00:00:00Z" }, now),
    ).toBe(false);
  });

  it("sanitizes untrusted permission payloads strictly to catalog keys", () => {
    const clean = sanitizePermissionMatrix({
      news: { edit: true }, // invalid area
      tournaments: { edit: true, nuclear_mode: true },
      rooms: { manage_rooms: "yes" }, // non-boolean
    });
    expect(clean).toEqual({ tournaments: { edit: true } });
    expect(resourceToPermissionArea("news")).toBe("content");
    expect(resourceToPermissionArea("audit_logs")).toBeNull();
    expect(buildDefaultSubAdminPermissions().rooms).toBeUndefined();
    expect(buildFullPermissionsMatrix().rooms?.manage_rooms).toBe(true);
  });
});

describe("Step 6 — Adversarial break-in tests (mocked players, limited sub-admins & 2FA enforcement)", () => {
  const mockedAuthState = {
    actor: null as null | Record<string, unknown>,
    staffConfig: null as null | StaffPermissionsConfig,
  };

  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocks normal player, missing-2FA admin, and limited sub-admin across admin & room routes", async () => {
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
      auth: async () => ({
        userId: mockedAuthState.actor?.clerkUserId ?? null,
      }),
      currentUser: async () => {
        const a = mockedAuthState.actor;
        if (!a) return null;
        return {
          id: a.clerkUserId,
          firstName: a.displayName,
          lastName: "",
          username: "tester",
          imageUrl: null,
          primaryEmailAddressId: "e1",
          emailAddresses: [{ id: "e1", emailAddress: a.email ?? "t@example.com" }],
          publicMetadata: { role: a.role === "player" ? undefined : a.role },
          twoFactorEnabled: Boolean(a.twoFactorEnabled),
        };
      },
      clerkClient: async () => ({}),
    }));

    const makeSb = () => ({
      from: (table: string) => {
        const builder: Record<string, unknown> = {
          select: () => builder,
          eq: () => builder,
          in: () => builder,
          is: () => builder,
          order: () => builder,
          limit: () => builder,
          update: () => builder,
          insert: () => builder,
          maybeSingle: async () => {
            if (table === "staff_permissions") {
              return { data: mockedAuthState.staffConfig, error: null };
            }
            if (table === "players") {
              return {
                data: {
                  id: mockedAuthState.actor?.playerId,
                  role: mockedAuthState.actor?.role === "admin" ? "admin" : "player",
                  display_name: mockedAuthState.actor?.displayName,
                  deleted_at: null,
                  is_suspended: false,
                  is_permanent_ban: false,
                  suspended_until: null,
                  suspension_reason: null,
                },
                error: null,
              };
            }
            return { data: null, error: null };
          },
          single: async () => ({ data: {}, error: null }),
        };
        return builder;
      },
      rpc: async () => ({
        data: [{ allowed: true, remaining: 99, reset_at: new Date(Date.now() + 60000).toISOString() }],
        error: null,
      }),
    });

    vi.doMock("@/lib/supabase", () => ({
      getServiceSupabase: makeSb,
    }));

    const { GET: adminResourceGet, POST: adminResourcePost } = await import(
      "@/app/api/admin/[resource]/route"
    );
    const { PATCH: adminResourcePatch, DELETE: adminResourceDelete } = await import(
      "@/app/api/admin/[resource]/[id]/route"
    );
    const { PUT: staffPermPut } = await import("@/app/api/admin/staff/permissions/route");
    const { GET: exportGet } = await import("@/app/api/admin/export/route");
    const { PUT: matchRoomPut } = await import("@/app/api/admin/matches/[id]/room/route");
    const { POST: mergePost } = await import("@/app/api/admin/teams/merge/route");
    const { POST: suspendPost } = await import("@/app/api/admin/players/[id]/suspend/route");

    const fakeUuid = "60000000-0000-4000-8000-000000000001";
    const sameOriginHeaders = {
      origin: "http://localhost:3000",
      host: "localhost:3000",
      "Content-Type": "application/json",
    };

    // 1. Normal player tries to access admin APIs -> ALL return 404
    mockedAuthState.actor = {
      clerkUserId: "user_player1",
      playerId: fakeUuid,
      role: "player",
      displayName: "Regular Player",
      email: "p@example.com",
      avatarUrl: null,
      twoFactorEnabled: false,
      suspended: false,
      suspensionReason: null,
      suspendedUntil: null,
    };

    expect(
      (
        await adminResourceGet(new NextRequest("http://localhost:3000/api/admin/tournaments"), {
          params: Promise.resolve({ resource: "tournaments" }),
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await staffPermPut(
          new NextRequest("http://localhost:3000/api/admin/staff/permissions", {
            method: "PUT",
            headers: sameOriginHeaders,
            body: JSON.stringify({ user_id: "user_player1", is_active: true, permissions: {} }),
          }),
        )
      ).status,
    ).toBe(404);
    expect((await exportGet(new NextRequest("http://localhost:3000/api/admin/export?type=players"))).status).toBe(404);
    expect(
      (
        await matchRoomPut(
          new NextRequest(`http://localhost:3000/api/admin/matches/${fakeUuid}/room`, {
            method: "PUT",
            headers: sameOriginHeaders,
            body: JSON.stringify({ room_id: "123", room_password: "abc" }),
          }),
          { params: Promise.resolve({ id: fakeUuid }) },
        )
      ).status,
    ).toBe(404);

    // 2. Super Admin WITHOUT 2FA -> ALL return 403 MFA_REQUIRED
    mockedAuthState.actor = {
      ...mockedAuthState.actor,
      role: "admin",
      twoFactorEnabled: false,
    };
    const mfaRes = await adminResourceGet(
      new NextRequest("http://localhost:3000/api/admin/tournaments"),
      { params: Promise.resolve({ resource: "tournaments" }) },
    );
    expect(mfaRes.status).toBe(403);
    expect(((await mfaRes.json()) as { code?: string }).code).toBe("MFA_REQUIRED");

    // 3. Limited Sub-Admin (WITH 2FA, only content.view) attempts unauthorized escalations -> ALL return 403
    mockedAuthState.actor = {
      ...mockedAuthState.actor,
      clerkUserId: "user_sublimited",
      role: "sub_admin",
      twoFactorEnabled: true,
    };
    mockedAuthState.staffConfig = {
      clerk_user_id: "user_sublimited",
      is_active: true,
      expires_at: null,
      permissions: { content: { view: true } },
      allowed_tournament_ids: null,
      allowed_game_ids: null,
      notes: "",
      updated_by_clerk_id: "user_admin",
      updated_at: null,
    };

    // Cannot grant themselves permissions
    expect(
      (
        await staffPermPut(
          new NextRequest("http://localhost:3000/api/admin/staff/permissions", {
            method: "PUT",
            headers: sameOriginHeaders,
            body: JSON.stringify({ user_id: "user_sublimited", is_active: true, permissions: {} }),
          }),
        )
      ).status,
    ).toBe(403);

    // Cannot view audit_logs
    expect(
      (
        await adminResourceGet(new NextRequest("http://localhost:3000/api/admin/audit_logs"), {
          params: Promise.resolve({ resource: "audit_logs" }),
        })
      ).status,
    ).toBe(403);

    // Cannot delete, suspend, merge, release rooms, or export
    expect(
      (
        await adminResourcePost(
          new NextRequest("http://localhost:3000/api/admin/news", {
            method: "POST",
            headers: sameOriginHeaders,
            body: JSON.stringify({ slug: "hack", title: "Hack", body_md: "Test content." }),
          }),
          { params: Promise.resolve({ resource: "news" }) },
        )
      ).status,
    ).toBe(403);

    expect(
      (
        await adminResourcePatch(
          new NextRequest(`http://localhost:3000/api/admin/tournaments/${fakeUuid}`, {
            method: "PATCH",
            headers: sameOriginHeaders,
            body: JSON.stringify({ title: "Nope" }),
          }),
          { params: Promise.resolve({ resource: "tournaments", id: fakeUuid }) },
        )
      ).status,
    ).toBe(403);

    expect(
      (
        await adminResourceDelete(
          new NextRequest(`http://localhost:3000/api/admin/news/${fakeUuid}`, {
            method: "DELETE",
            headers: sameOriginHeaders,
          }),
          { params: Promise.resolve({ resource: "news", id: fakeUuid }) },
        )
      ).status,
    ).toBe(403);

    expect(
      (
        await suspendPost(
          new NextRequest(`http://localhost:3000/api/admin/players/${fakeUuid}/suspend`, {
            method: "POST",
            headers: sameOriginHeaders,
            body: JSON.stringify({ reason: "Unauthorized attempt", duration_hours: 24 }),
          }),
          { params: Promise.resolve({ id: fakeUuid }) },
        )
      ).status,
    ).toBe(403);

    expect(
      (
        await mergePost(
          new NextRequest("http://localhost:3000/api/admin/teams/merge", {
            method: "POST",
            headers: sameOriginHeaders,
            body: JSON.stringify({ source_team_id: fakeUuid, target_team_id: "60000000-0000-4000-8000-000000000002" }),
          }),
        )
      ).status,
    ).toBe(403);

    expect(
      (
        await matchRoomPut(
          new NextRequest(`http://localhost:3000/api/admin/matches/${fakeUuid}/room`, {
            method: "PUT",
            headers: sameOriginHeaders,
            body: JSON.stringify({ room_id: "123", room_password: "abc" }),
          }),
          { params: Promise.resolve({ id: fakeUuid }) },
        )
      ).status,
    ).toBe(403);

    expect((await exportGet(new NextRequest("http://localhost:3000/api/admin/export?type=players"))).status).toBe(403);
  });

  it("denies room credentials to suspended & unapproved players, returns decrypted secret ONLY to approved non-suspended player", async () => {
    const keyB64 = Buffer.alloc(32, 7).toString("base64");
    process.env.ROOM_SECRET_ENCRYPTION_KEY = keyB64;
    const { encryptRoomSecret } = await import("@/lib/crypto");

    const MATCH_ID = "60000000-0000-4000-8000-000000000010";
    const TOURN_ID = "50000000-0000-4000-8000-000000000010";
    const roomState = {
      playerId: "70000000-0000-4000-8000-000000000001",
      suspended: false,
      approved: false,
      released: true,
    };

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
      auth: async () => ({ userId: "user_p_room" }),
      currentUser: async () => ({
        id: "user_p_room",
        firstName: "Player",
        lastName: "One",
        username: "p1",
        imageUrl: null,
        primaryEmailAddressId: "e1",
        emailAddresses: [{ id: "e1", emailAddress: "p1@example.com" }],
        publicMetadata: {},
        twoFactorEnabled: false,
      }),
    }));
    vi.doMock("@/lib/supabase", () => ({
      getServiceSupabase: () => ({
        from: (table: string) => {
          const b: Record<string, unknown> = {
            select: () => b,
            eq: () => b,
            is: () => b,
            in: () => b,
            maybeSingle: async () => {
              if (table === "players") {
                return {
                  data: {
                    id: roomState.playerId,
                    role: "player",
                    display_name: "Player One",
                    deleted_at: null,
                    is_suspended: roomState.suspended,
                    is_permanent_ban: false,
                    suspended_until: roomState.suspended ? "2099-01-01T00:00:00Z" : null,
                    suspension_reason: roomState.suspended ? "Fair play breach" : null,
                  },
                  error: null,
                };
              }
              if (table === "matches") {
                return {
                  data: {
                    id: MATCH_ID,
                    tournament_id: TOURN_ID,
                    room_released: roomState.released,
                    room_released_at: "2026-12-22T10:00:00Z",
                    room_release_at: null,
                    room_revision: 1,
                    room_rules_reminder: "Join 15m early",
                    team_a_id: null,
                    team_b_id: null,
                    tournament: { game_id: null },
                  },
                  error: null,
                };
              }
              if (table === "match_room_secrets") {
                return {
                  data: {
                    room_id_encrypted: encryptRoomSecret("998877"),
                    room_password_encrypted: encryptRoomSecret("HYD-SAFE"),
                    updated_at: "2026-12-22T10:00:00Z",
                  },
                  error: null,
                };
              }
              return { data: null, error: null };
            },
            then: (resolve: (val: unknown) => unknown) => {
              if (table === "registrations") {
                return resolve({
                  data: roomState.approved
                    ? [{ id: "r1", team_id: "t1", status: "approved", deleted_at: null }]
                    : [],
                  error: null,
                });
              }
              return resolve({ data: [], error: null });
            },
          };
          return b;
        },
        rpc: async () => ({
          data: [{ allowed: true, remaining: 99, reset_at: new Date(Date.now() + 60000).toISOString() }],
          error: null,
        }),
      }),
    }));

    const { GET: roomGet } = await import("@/app/api/matches/[id]/room/route");
    const call = () =>
      roomGet(new NextRequest(`http://localhost:3000/api/matches/${MATCH_ID}/room`), {
        params: Promise.resolve({ id: MATCH_ID }),
      });

    // Unapproved logged-in user -> 403, zero password returned
    const r1 = await call();
    expect(r1.status).toBe(403);
    expect(await r1.text()).not.toContain("HYD-SAFE");

    // Approved BUT suspended -> 403, zero password returned
    roomState.approved = true;
    roomState.suspended = true;
    const r2 = await call();
    expect(r2.status).toBe(403);
    expect(await r2.text()).not.toContain("HYD-SAFE");

    // Approved & NOT suspended, but unreleased -> 403
    roomState.suspended = false;
    roomState.released = false;
    const r3 = await call();
    expect(r3.status).toBe(403);
    expect(await r3.text()).not.toContain("HYD-SAFE");

    // Approved, NOT suspended, released -> 200 with decrypted credentials + no-store
    roomState.released = true;
    const r4 = await call();
    expect(r4.status).toBe(200);
    expect(r4.headers.get("cache-control")).toContain("no-store");
    const body = (await r4.json()) as { room_id: string; room_password: string };
    expect(body.room_id).toBe("998877");
    expect(body.room_password).toBe("HYD-SAFE");
  });
});
