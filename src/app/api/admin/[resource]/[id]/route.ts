import { after, NextResponse, type NextRequest } from "next/server";
import { z, type ZodTypeAny } from "zod";
import { authorizeAdminApi, logAdminAudit } from "@/lib/auth";
import { formatDbError } from "@/lib/db-errors";
import {
  collectTournamentRecipients,
  enqueueEmails,
  processEmailQueue,
} from "@/lib/email-queue";
import { isSupabaseConfigured } from "@/lib/env";
import {
  SUPER_ADMIN_ONLY_RESOURCES,
  resourceToPermissionArea,
} from "@/lib/permissions";
import { flattenAdminPlayerRow, mergePlayerMeta } from "@/lib/player-meta";
import { revalidateForResource } from "@/lib/revalidate";
import {
  checkRateLimit,
  getClientIp,
  getUserAgent,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";
import { formatIST } from "@/lib/utils";
import { parseYouTubeVideoId } from "@/lib/youtube";
import {
  badgeSchema,
  gallerySchema,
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
  playerBadgeSchema,
  pointsRuleSchema,
  scoreSchema,
  seasonSchema,
  seasonStandingSchema,
  siteNavSchema,
  socialLinkSchema,
  socialPostSchema,
  sponsorAdSchema,
  teamSchema,
  toPatchSchema,
  tournamentSchema,
  trophySchema,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * PATCH schemas intentionally unwrap all `.default()` wrappers so omitted keys
 * are NEVER injected into partial updates (fixing both unmigrated-column
 * PGRST204 failures and silent news unpublishing on Hide/Show toggles).
 */
const UPDATE_SCHEMAS: Record<string, ZodTypeAny> = {
  games: toPatchSchema(gameSchema),
  tournaments: toPatchSchema(tournamentSchema),
  matches: toPatchSchema(matchSchema),
  scores: toPatchSchema(scoreSchema),
  points_rules: toPatchSchema(pointsRuleSchema),
  teams: toPatchSchema(teamSchema),
  players: toPatchSchema(playerAdminSchema),
  news: toPatchSchema(newsSchema),
  gallery: toPatchSchema(gallerySchema),
  page_content: toPatchSchema(pageContentSchema),
  seasons: toPatchSchema(seasonSchema),
  home_banners: toPatchSchema(homeBannerSchema),
  home_sections: toPatchSchema(homeSectionSchema),
  partners: toPatchSchema(partnerSchema),
  sponsor_ads: toPatchSchema(sponsorAdSchema),
  season_standings: toPatchSchema(seasonStandingSchema),
  media_videos: toPatchSchema(mediaVideoSchema),
  social_links: toPatchSchema(socialLinkSchema),
  social_posts: toPatchSchema(socialPostSchema),
  site_navigation: toPatchSchema(siteNavSchema),
  legal_pages: toPatchSchema(legalPageSchema),
  trophies: toPatchSchema(trophySchema),
  badges: toPatchSchema(badgeSchema),
  player_badges: toPatchSchema(playerBadgeSchema),
  contact_messages: z.object({
    status: z.enum(["new", "read", "replied", "archived"]),
  }),
  deletion_requests: z.object({
    status: z.enum(["pending", "completed", "cancelled"]),
  }),
};

const SOFT_DELETABLE = new Set([
  "games",
  "tournaments",
  "matches",
  "scores",
  "points_rules",
  "teams",
  "players",
  "registrations",
  "news",
  "gallery",
  "contact_messages",
  "seasons",
  "home_banners",
  "home_sections",
  "partners",
  "sponsor_ads",
  "season_standings",
  "media_videos",
  "social_links",
  "social_posts",
  "site_navigation",
  "legal_pages",
  "trophies",
  "badges",
  "player_badges",
]);

function notFound() {
  return NextResponse.json({ error: "Not found." }, { status: 404 });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ resource: string; id: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:patch:${ip}`, limit: 90, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const { resource, id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return notFound();

  const isSuperOnly = SUPER_ADMIN_ONLY_RESOURCES.has(resource);
  const schema = UPDATE_SCHEMAS[resource];
  if (!schema) {
    const authFail = await authorizeAdminApi({});
    return authFail.ok ? notFound() : authFail.response;
  }

  const area = resourceToPermissionArea(resource);
  const authRes = await authorizeAdminApi({
    superAdminOnly: isSuperOnly,
    area: isSuperOnly ? undefined : (area ?? undefined),
    action: isSuperOnly ? undefined : "edit",
  });
  if (!authRes.ok) return authRes.response;
  const { actor, config } = authRes;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const rawObj =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const expectedUpdatedAt =
    typeof rawObj.expected_updated_at === "string" && rawObj.expected_updated_at.trim()
      ? rawObj.expected_updated_at.trim()
      : null;

  const parsed = schema.safeParse(rawObj);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const updates: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(parsed.data as Record<string, unknown>)) {
    if (v !== undefined) updates[k] = v;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No editable fields provided." }, { status: 400 });
  }

  const sb = getServiceSupabase();
  const { data: before } = await sb.from(resource).select("*").eq("id", id).maybeSingle();
  if (!before) return notFound();
  const beforeRow = before as Record<string, unknown>;

  // Optimistic concurrency check (prevents silently overwriting another admin's edit)
  if (
    expectedUpdatedAt &&
    typeof beforeRow.updated_at === "string" &&
    new Date(expectedUpdatedAt).getTime() !== new Date(beforeRow.updated_at).getTime()
  ) {
    return NextResponse.json(
      {
        error:
          "This record was updated by someone else while you were editing. Refresh and re-apply your changes.",
        code: "VERSION_CONFLICT",
      },
      { status: 409 },
    );
  }

  // Enforce sub-admin tournament/game scope on target row
  if (config && actor.role === "sub_admin") {
    const targetTournamentId =
      resource === "tournaments"
        ? id
        : typeof beforeRow.tournament_id === "string"
          ? beforeRow.tournament_id
          : null;
    const targetGameId =
      resource === "games"
        ? id
        : typeof beforeRow.game_id === "string"
          ? beforeRow.game_id
          : null;
    if (
      targetTournamentId &&
      config.allowed_tournament_ids &&
      config.allowed_tournament_ids.length > 0 &&
      !config.allowed_tournament_ids.includes(targetTournamentId)
    ) {
      return NextResponse.json(
        { error: "You are not allowed to edit this tournament." },
        { status: 403 },
      );
    }
    if (
      targetGameId &&
      config.allowed_game_ids &&
      config.allowed_game_ids.length > 0 &&
      !config.allowed_game_ids.includes(targetGameId)
    ) {
      return NextResponse.json(
        { error: "You are not allowed to edit this game." },
        { status: 403 },
      );
    }

    // Require `publish` permission to toggle publish status, visibility, or results_published
    const changingPublish =
      ("publish_status" in updates && updates.publish_status !== beforeRow.publish_status) ||
      ("published" in updates && updates.published !== beforeRow.published) ||
      ("results_published" in updates &&
        updates.results_published !== beforeRow.results_published) ||
      ("results_locked" in updates && updates.results_locked !== beforeRow.results_locked) ||
      (resource === "tournaments" &&
        "status" in updates &&
        updates.status !== beforeRow.status &&
        (updates.status === "registration_open" || updates.status === "live" || updates.status === "completed"));
    if (changingPublish && area && config.permissions?.[area]?.publish !== true) {
      return NextResponse.json(
        { error: `You need 'publish' permission in '${area}' to perform this change.` },
        { status: 403 },
      );
    }
  }

  // Block editing scores when match or score itself is locked (unless unlocking)
  if (resource === "scores") {
    const isOnlyUnlocking =
      Object.keys(updates).length === 1 && updates.is_locked === false;
    if (!isOnlyUnlocking) {
      if (beforeRow.is_locked === true) {
        return NextResponse.json(
          { error: "This score is locked. Unlock it before making corrections." },
          { status: 409 },
        );
      }
      const matchId = String(beforeRow.match_id ?? "");
      if (matchId) {
        const { data: mRow } = await sb
          .from("matches")
          .select("results_locked")
          .eq("id", matchId)
          .maybeSingle();
        if (mRow?.results_locked === true) {
          return NextResponse.json(
            { error: "Match results are locked. Unlock match results first." },
            { status: 409 },
          );
        }
      }
      // Require an adjustment reason when changing numeric score fields
      const scoreChanged =
        ("placement" in updates && Number(updates.placement) !== Number(beforeRow.placement)) ||
        ("kills" in updates && Number(updates.kills) !== Number(beforeRow.kills)) ||
        ("bonus_points" in updates &&
          Number(updates.bonus_points) !== Number(beforeRow.bonus_points)) ||
        ("penalty_points" in updates &&
          Number(updates.penalty_points) !== Number(beforeRow.penalty_points));
      if (scoreChanged && !String(updates.adjustment_reason ?? "").trim()) {
        updates.adjustment_reason = "Score correction by admin";
      }
    }
  }

  if (resource === "media_videos" && typeof updates.youtube_url === "string") {
    const vid = parseYouTubeVideoId(updates.youtube_url);
    if (!vid) {
      return NextResponse.json(
        { error: "Only valid HTTPS YouTube links are allowed." },
        { status: 400 },
      );
    }
    updates.youtube_video_id = vid;
  }

  if (resource === "news") {
    // Only synchronize published/publish_status if the caller EXPLICITLY changed one of them!
    if ("publish_status" in updates) {
      updates.published = updates.publish_status === "published";
      if (updates.published && !beforeRow.published_at) {
        updates.published_at = new Date().toISOString();
      }
    } else if ("published" in updates) {
      updates.publish_status = updates.published ? "published" : "draft";
      if (updates.published && !beforeRow.published_at) {
        updates.published_at = new Date().toISOString();
      }
    }
  }

  if (
    resource === "page_content" &&
    (beforeRow.page_key === "security_settings" || updates.page_key === "security_settings") &&
    actor.role !== "admin"
  ) {
    return NextResponse.json(
      { error: "Only a Super Admin can modify security settings." },
      { status: 403 },
    );
  }
  if (
    resource === "page_content" &&
    (beforeRow.page_key === "site_settings" ||
      updates.page_key === "site_settings" ||
      beforeRow.page_key === "site_branding" ||
      updates.page_key === "site_branding" ||
      beforeRow.page_key === "site-branding" ||
      updates.page_key === "site-branding") &&
    actor.role === "sub_admin" &&
    config?.permissions?.settings?.edit !== true
  ) {
    return NextResponse.json(
      { error: "You do not have permission to edit site settings or branding." },
      { status: 403 },
    );
  }

  if (resource === "players") {
    const hasPlayRole = "play_role" in updates;
    const hasTags = "tags" in updates;
    const hasWins = "wins" in updates;
    const playRole = updates.play_role as string | null | undefined;
    const tags = updates.tags as string[] | undefined;
    const wins = updates.wins as number | undefined;
    delete updates.play_role;
    delete updates.tags;
    delete updates.wins;
    if (hasPlayRole || hasTags || hasWins) {
      updates.in_game_ids = mergePlayerMeta(beforeRow.in_game_ids, {
        ...(hasPlayRole ? { play_role: playRole ?? null } : {}),
        ...(hasTags ? { tags: tags ?? [] } : {}),
        ...(hasWins ? { wins: wins ?? 0 } : {}),
      });
    }
    if (updates.email_private === "") updates.email_private = null;
    if (updates.title === "") updates.title = null;
  }

  if (resource === "deletion_requests" && updates.status === "completed") {
    updates.processed_at = new Date().toISOString();
    const playerId = typeof beforeRow.player_id === "string" ? beforeRow.player_id : null;
    if (playerId) {
      await sb
        .from("players")
        .update({
          display_name: "Deleted Player",
          email_private: null,
          phone_private: null,
          guardian_name: null,
          avatar_url: null,
          bio: "",
          deleted_at: new Date().toISOString(),
        })
        .eq("id", playerId);
    }
  }

  const { data: afterData, error } = await sb
    .from(resource)
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    const fmt = formatDbError(error, resource);
    return NextResponse.json({ error: fmt.message, code: fmt.code }, { status: fmt.status });
  }

  const afterRaw = afterData as Record<string, unknown>;
  const afterRow = resource === "players" ? flattenAdminPlayerRow(afterRaw) : afterRaw;

  // Record score revision snapshot for one-click Undo
  if (resource === "scores") {
    await sb.from("score_revisions").insert({
      score_id: id,
      tournament_id: afterRow.tournament_id,
      match_id: afterRow.match_id,
      team_id: afterRow.team_id,
      before_state: beforeRow,
      after_state: afterRow,
      reason: String(updates.adjustment_reason ?? "Score updated"),
      changed_by_clerk_id: actor.clerkUserId,
    });
  }

  // Enqueue INDIVIDUAL schedule-change emails (NEVER BCC!) when match start time changes
  if (
    resource === "matches" &&
    typeof updates.starts_at === "string" &&
    updates.starts_at !== beforeRow.starts_at
  ) {
    const tournamentId = String(afterRow.tournament_id);
    const matchTitle = String(afterRow.title ?? "Match");
    const oldTimeIST = beforeRow.starts_at ? formatIST(String(beforeRow.starts_at)) : undefined;
    const newTimeIST = formatIST(String(afterRow.starts_at));
    const reason = typeof rawObj.schedule_reason === "string" ? rawObj.schedule_reason.trim() : undefined;

    after(async () => {
      try {
        const { tournamentTitle, recipients } = await collectTournamentRecipients({
          tournamentId,
          recipientScope: "approved",
        });
        const enq = await enqueueEmails(
          recipients.map((r) => ({
            idempotencyKey: `schedule_change:${id}:${String(afterRow.starts_at)}:${r.email}`,
            eventType: "schedule_change",
            recipientEmail: r.email,
            recipientName: r.name,
            recipientPlayerId: r.playerId,
            tournamentId,
            matchId: id,
            subject: `Schedule update — ${matchTitle}`,
            payload: {
              tournament_title: tournamentTitle,
              match_title: matchTitle,
              old_time_ist: oldTimeIST,
              new_time_ist: newTimeIST,
              reason,
            },
            createdByClerkId: actor.clerkUserId,
          })),
        );
        if (enq.jobIds.length > 0) {
          await processEmailQueue({ jobIds: enq.jobIds });
        }
      } catch (err) {
        console.error("Schedule change email enqueue error:", err instanceof Error ? err.message : "unknown");
      }
    });
  }

  if (resource === "players" && typeof beforeRow.handle === "string" && beforeRow.handle !== afterRow.handle) {
    revalidateForResource("players", beforeRow.handle);
  }
  revalidateForResource(
    resource,
    resource === "players" && typeof afterRow.handle === "string"
      ? afterRow.handle
      : typeof afterRow.slug === "string"
        ? afterRow.slug
        : typeof beforeRow.slug === "string"
          ? beforeRow.slug
          : null,
  );

  await logAdminAudit({
    actor,
    action:
      resource === "page_content" && beforeRow.page_key === "security_settings"
        ? "security_settings_change"
        : "update",
    entityType: resource,
    entityId: id,
    beforeState: beforeRow,
    afterState: afterRow,
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `Updated ${resource} fields: ${Object.keys(updates).join(", ")}`,
  });

  return NextResponse.json({ data: afterRow }, { status: 200, headers: { "Cache-Control": "no-store" } });
}

/**
 * SOFT DELETE: Never permanently deletes rows from the database.
 * Sets deleted_at & deleted_by so any record can be restored from the Admin Panel.
 */
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ resource: string; id: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:delete:${ip}`, limit: 40, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const { resource, id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return notFound();
  if (!SOFT_DELETABLE.has(resource)) {
    const authFail = await authorizeAdminApi({});
    return authFail.ok ? notFound() : authFail.response;
  }

  const area = resourceToPermissionArea(resource);
  const authRes = await authorizeAdminApi({
    area: area ?? undefined,
    action: "delete",
  });
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  const sb = getServiceSupabase();
  const { data: before } = await sb.from(resource).select("*").eq("id", id).maybeSingle();
  if (!before) return notFound();
  const beforeRow = before as Record<string, unknown>;

  const { data: softDeleted, error } = await sb
    .from(resource)
    .update({
      deleted_at: new Date().toISOString(),
      deleted_by: actor.clerkUserId,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    const fmt = formatDbError(error, resource);
    return NextResponse.json({ error: fmt.message, code: fmt.code }, { status: fmt.status });
  }

  revalidateForResource(resource, typeof beforeRow.slug === "string" ? beforeRow.slug : null);

  await logAdminAudit({
    actor,
    action: "soft_delete",
    entityType: resource,
    entityId: id,
    beforeState: beforeRow,
    afterState: softDeleted as Record<string, unknown>,
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `Soft-deleted ${resource} record (restorable)`,
  });

  return NextResponse.json(
    { ok: true, id, soft_deleted: true, data: softDeleted },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
