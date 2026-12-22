import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { buildFullPermissionsMatrix, type StaffPermissionsConfig } from "@/lib/permissions";

/**
 * Step 1 requirement:
 * "Add tests that edit and save each record type as admin and as sub-admin."
 *
 * Uses an in-memory mock Supabase client so NO production/live database rows are touched.
 */
describe("Step 1 — Edit and save every record type as Admin and Sub-Admin", () => {
  const U1 = "10000000-0000-4000-8000-000000000001";
  const U2 = "20000000-0000-4000-8000-000000000002";

  const state = {
    actor: null as null | Record<string, unknown>,
    lastUpdate: null as null | { table: string; payload: Record<string, unknown> },
  };

  function makeMockSupabase() {
    const baseRow = (table: string): Record<string, unknown> => ({
      id: U1,
      slug: "sample-slug",
      title: "Sample Title",
      name: "Sample Name",
      headline: "Sample Headline",
      label: "Sample Label",
      section_key: "partners",
      page_key: "contact",
      tournament_id: U2,
      match_id: U2,
      team_id: U2,
      game_id: U2,
      placement: 1,
      kills: 2,
      bonus_points: 0,
      penalty_points: 0,
      notes: null, // Explicitly tests DB null notes!
      published: true,
      publish_status: "published",
      is_visible: true,
      is_locked: false,
      results_locked: false,
      updated_at: "2026-12-22T10:00:00.000Z",
      _table: table,
    });

    const chainFor = (table: string) => {
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq: () => builder,
        in: () => builder,
        is: () => builder,
        or: () => builder,
        order: () => builder,
        limit: () => builder,
        maybeSingle: async () => {
          if (table === "staff_permissions") {
            return { data: fullSubAdminConfig, error: null };
          }
          if (table === "players" && state.actor) {
            return {
              data: {
                ...baseRow(table),
                id: state.actor.playerId,
                role: state.actor.role === "admin" ? "admin" : "player",
                deleted_at: null,
                is_suspended: false,
                is_permanent_ban: false,
                suspended_until: null,
                suspension_reason: null,
              },
              error: null,
            };
          }
          return { data: baseRow(table), error: null };
        },
        single: async () => ({
          data: { ...baseRow(table), ...(state.lastUpdate?.payload ?? {}) },
          error: null,
        }),
        insert: (payload: Record<string, unknown>) => {
          if (table !== "audit_logs" && table !== "score_revisions") {
            state.lastUpdate = { table, payload };
          }
          return builder;
        },
        upsert: (payload: Record<string, unknown>) => {
          if (table !== "audit_logs" && table !== "score_revisions") {
            state.lastUpdate = { table, payload };
          }
          return builder;
        },
        update: (payload: Record<string, unknown>) => {
          if (table !== "audit_logs" && table !== "score_revisions") {
            state.lastUpdate = { table, payload };
          }
          return builder;
        },
        then: (resolve: (val: unknown) => unknown) =>
          resolve({ data: [baseRow(table)], error: null }),
      };
      return builder;
    };

    return {
      from: (table: string) => chainFor(table),
      rpc: async () => ({
        data: [{ allowed: true, remaining: 99, reset_at: new Date(Date.now() + 60000).toISOString() }],
        error: null,
      }),
    };
  }

  beforeEach(() => {
    vi.resetModules();
    state.lastUpdate = null;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const fullSubAdminConfig: StaffPermissionsConfig = {
    clerk_user_id: "user_sub_editor",
    is_active: true,
    expires_at: null,
    permissions: buildFullPermissionsMatrix(),
    allowed_tournament_ids: null,
    allowed_game_ids: null,
    notes: "Full test sub-admin",
    updated_by_clerk_id: "user_admin",
    updated_at: null,
  };

  const cases: Array<[string, Record<string, unknown>]> = [
    ["games", { name: "BGMI Updated" }],
    ["tournaments", { title: "Updated Cup" }],
    ["matches", { title: "Updated Match 1" }],
    ["scores", { kills: 9, notes: null }],
    ["points_rules", { kill_points: 2 }],
    ["teams", { name: "Deccan Ronin Pro" }],
    ["players", { display_name: "Ace Updated" }],
    ["news", { is_visible: false }],
    ["gallery", { title: "New Caption" }],
    ["page_content", { title: "Contact Updated" }],
    ["seasons", { name: "Season 2" }],
    ["home_banners", { headline: "New Hero Banner" }],
    ["home_sections", { title: "Updated Partners" }],
    ["partners", { name: "New Sponsor" }],
    ["season_standings", { season_points: 150 }],
    ["media_videos", { title: "Updated VOD" }],
    ["social_links", { label: "Discord HQ" }],
    ["social_posts", { caption: "Updated live post!" }],
    ["site_navigation", { label: "Events" }],
    ["legal_pages", { title: "Updated Terms" }],
    ["contact_messages", { status: "replied" }],
  ];

  for (const role of ["admin", "sub_admin"] as const) {
    it(`edits and saves all ${cases.length} record types as ${role} without injecting stale defaults`, async () => {
      state.actor = {
        clerkUserId: role === "admin" ? "user_admin" : "user_sub_editor",
        playerId: U1,
        role,
        displayName: role === "admin" ? "Super Admin" : "Sub Admin",
        email: `${role}@example.com`,
        avatarUrl: null,
        twoFactorEnabled: true,
        suspended: false,
        suspensionReason: null,
        suspendedUntil: null,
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
        auth: async () => ({
          userId: state.actor?.clerkUserId ?? null,
        }),
        currentUser: async () => {
          const a = state.actor;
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
      vi.doMock("@/lib/supabase", () => ({
        getServiceSupabase: () => makeMockSupabase(),
      }));

      const { PATCH } = await import("@/app/api/admin/[resource]/[id]/route");

      for (const [resource, patchPayload] of cases) {
        state.lastUpdate = null;
        const req = new NextRequest(`http://localhost:3000/api/admin/${resource}/${U1}`, {
          method: "PATCH",
          headers: {
            origin: "http://localhost:3000",
            host: "localhost:3000",
            "Content-Type": "application/json",
          },
          body: JSON.stringify(patchPayload),
        });
        const res = await PATCH(req, { params: Promise.resolve({ resource, id: U1 }) });
        const json = (await res.json()) as { data?: Record<string, unknown>; error?: string };

        expect(res.status, `${role} PATCH ${resource} failed: ${json.error}`).toBe(200);
        expect(json.data).toBeTruthy();

        const last = state.lastUpdate as { table: string; payload: Record<string, unknown> } | null;
        // Verify news Hide toggle NEVER resets `published` to false!
        if (resource === "news") {
          expect(last?.payload.published).toBeUndefined();
          expect(last?.payload.publish_status).toBeUndefined();
        }
        // Verify tournament edit NEVER injects unmigrated 0003 columns!
        if (resource === "tournaments") {
          expect(last?.payload.is_featured).toBeUndefined();
          expect(last?.payload.series_name).toBeUndefined();
        }
      }
    }, 15000);
  }
});
