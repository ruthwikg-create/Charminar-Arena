import { NextResponse, type NextRequest } from "next/server";
import { authorizeAdminApi, logAdminAudit } from "@/lib/auth";
import { formatDbError } from "@/lib/db-errors";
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
  tournamentSchema,
  trophySchema,
} from "@/lib/validation";
import type { ZodTypeAny } from "zod";

export const dynamic = "force-dynamic";

const READABLE_TABLES = new Set([
  "games",
  "tournaments",
  "matches",
  "scores",
  "points_rules",
  "teams",
  "team_members",
  "players",
  "registrations",
  "news",
  "gallery",
  "page_content",
  "contact_messages",
  "audit_logs",
  "deletion_requests",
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

const CREATE_SCHEMAS: Record<string, ZodTypeAny> = {
  games: gameSchema,
  tournaments: tournamentSchema,
  matches: matchSchema,
  scores: scoreSchema,
  points_rules: pointsRuleSchema,
  teams: teamSchema,
  players: playerAdminSchema,
  news: newsSchema,
  gallery: gallerySchema,
  page_content: pageContentSchema,
  seasons: seasonSchema,
  home_banners: homeBannerSchema,
  home_sections: homeSectionSchema,
  partners: partnerSchema,
  sponsor_ads: sponsorAdSchema,
  season_standings: seasonStandingSchema,
  media_videos: mediaVideoSchema,
  social_links: socialLinkSchema,
  social_posts: socialPostSchema,
  site_navigation: siteNavSchema,
  legal_pages: legalPageSchema,
  trophies: trophySchema,
  badges: badgeSchema,
  player_badges: playerBadgeSchema,
};

const ASC_SORT_TABLES = new Set([
  "games",
  "gallery",
  "points_rules",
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

const SOFT_DELETE_TABLES = new Set([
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

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ resource: string }> },
) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:get:${ip}`, limit: 150, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const { resource } = await context.params;
  if (!READABLE_TABLES.has(resource)) {
    const authFail = await authorizeAdminApi({});
    return authFail.ok ? notFound() : authFail.response;
  }

  const isSuperOnly = SUPER_ADMIN_ONLY_RESOURCES.has(resource);
  const area = resourceToPermissionArea(resource);
  const authRes = await authorizeAdminApi({
    superAdminOnly: isSuperOnly,
    area: isSuperOnly ? undefined : (area ?? undefined),
    action: isSuperOnly ? undefined : "view",
  });
  if (!authRes.ok) return authRes.response;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ data: [], configured: false }, { status: 200 });
  }

  const sb = getServiceSupabase();
  const sp = request.nextUrl.searchParams;
  const includeDeleted = sp.get("include_deleted") === "1";
  const filterBanned = sp.get("banned") === "1";
  const tournamentFilter = sp.get("tournament_id");
  const search = sp.get("q")?.trim().slice(0, 80);

  // `player_badges` has no text columns — resolve the search term against the
  // linked player name/handle and the badge label so admins can search by either.
  let badgeSearchHandled = false;
  let badgeSearchPlayerIds: string[] = [];
  let badgeSearchBadgeIds: string[] = [];
  if (search && resource === "player_badges") {
    badgeSearchHandled = true;
    const like = `%${search}%`;
    const [pRes, bRes] = await Promise.all([
      sb.from("players").select("id").or(`display_name.ilike.${like},handle.ilike.${like}`).limit(200),
      sb.from("badges").select("id").ilike("label", like).limit(200),
    ]);
    badgeSearchPlayerIds = ((pRes.data ?? []) as Array<{ id: string }>).map((r) => r.id);
    badgeSearchBadgeIds = ((bRes.data ?? []) as Array<{ id: string }>).map((r) => r.id);
  }

  let orderColumn = "created_at";
  if (resource === "points_rules") orderColumn = "name";
  else if (resource === "page_content") orderColumn = "updated_at";
  else if (resource === "deletion_requests") orderColumn = "requested_at";
  else if (resource === "team_members") orderColumn = "joined_at";
  else if (ASC_SORT_TABLES.has(resource)) orderColumn = "sort_order";

  let query = sb
    .from(resource)
    .select("*")
    .order(orderColumn, { ascending: ASC_SORT_TABLES.has(resource) })
    .limit(300);

  if (SOFT_DELETE_TABLES.has(resource) && !includeDeleted) {
    query = query.is("deleted_at", null);
  }
  if (badgeSearchHandled) {
    const parts: string[] = [];
    if (badgeSearchPlayerIds.length) parts.push(`player_id.in.(${badgeSearchPlayerIds.join(",")})`);
    if (badgeSearchBadgeIds.length) parts.push(`badge_id.in.(${badgeSearchBadgeIds.join(",")})`);
    query =
      parts.length > 0
        ? query.or(parts.join(","))
        : query.eq("player_id", "00000000-0000-0000-0000-000000000000");
  }
  if (resource === "players" && filterBanned) {
    query = query.or("is_suspended.eq.true,is_permanent_ban.eq.true");
  }
  if (
    tournamentFilter &&
    /^[0-9a-f-]{36}$/i.test(tournamentFilter) &&
    ["matches", "scores", "registrations"].includes(resource)
  ) {
    query = query.eq("tournament_id", tournamentFilter);
  }

  // Enforce sub-admin tournament/game scope on reads
  const allowedTournaments = authRes.config?.allowed_tournament_ids;
  const allowedGames = authRes.config?.allowed_game_ids;
  if (allowedTournaments && allowedTournaments.length > 0) {
    if (resource === "tournaments") query = query.in("id", allowedTournaments);
    else if (["matches", "scores", "registrations"].includes(resource)) {
      query = query.in("tournament_id", allowedTournaments);
    }
  }
  if (allowedGames && allowedGames.length > 0) {
    if (resource === "games") query = query.in("id", allowedGames);
    else if (resource === "tournaments") query = query.in("game_id", allowedGames);
  }

  if (resource === "audit_logs") {
    const actionFilter = sp.get("action")?.trim();
    const entityFilter = sp.get("entity_type")?.trim();
    if (actionFilter) query = query.eq("action", actionFilter);
    if (entityFilter) query = query.eq("entity_type", entityFilter);
  }

  let { data, error } = await query;

  // Fallback if `deleted_at` or `sort_order` isn't migrated yet before ALL_IN_ONE_SETUP.sql is applied
  if (error && (error.code === "PGRST204" || error.code === "42703")) {
    let retry = await sb
      .from(resource)
      .select("*")
      .order(orderColumn, { ascending: ASC_SORT_TABLES.has(resource) })
      .limit(300);
    if (retry.error && (retry.error.code === "PGRST204" || retry.error.code === "42703")) {
      retry = await sb.from(resource).select("*").limit(300);
    }
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    const fmt = formatDbError(error, resource);
    return NextResponse.json({ error: fmt.message, code: fmt.code }, { status: fmt.status });
  }

  let rows = (data ?? []) as Array<Record<string, unknown>>;
  if (resource === "players") {
    rows = rows.map(flattenAdminPlayerRow);
  }

  // Optional safe in-memory text search on common label fields
  if (search && !badgeSearchHandled) {
    const needle = search.toLowerCase();
    rows = rows.filter((r) => {
      const textHit = [
        "title",
        "headline",
        "name",
        "display_name",
        "handle",
        "slug",
        "team_name",
        "email_private",
        "captain_ign",
        "in_game_name",
        "in_game_id",
        "play_role",
        "action",
        "entity_type",
      ].some((k) => typeof r[k] === "string" && (r[k] as string).toLowerCase().includes(needle));
      if (textHit) return true;
      if (Array.isArray(r.tags)) {
        return r.tags.some((t) => typeof t === "string" && t.toLowerCase().includes(needle));
      }
      return false;
    });
  }

  return NextResponse.json(
    { data: rows },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ resource: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:post:${ip}`, limit: 60, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const { resource } = await context.params;
  const schema = CREATE_SCHEMAS[resource];
  if (!schema) {
    const authFail = await authorizeAdminApi({});
    return authFail.ok ? notFound() : authFail.response;
  }

  const area = resourceToPermissionArea(resource);
  const authRes = await authorizeAdminApi({
    area: area ?? undefined,
    action: "add",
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

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const payload = { ...(parsed.data as Record<string, unknown>) };

  // Scope enforcement for sub-admins creating tournaments/matches/scores
  if (config) {
    const tid =
      resource === "matches" || resource === "scores"
        ? (payload.tournament_id as string | undefined)
        : undefined;
    if (
      tid &&
      config.allowed_tournament_ids &&
      config.allowed_tournament_ids.length > 0 &&
      !config.allowed_tournament_ids.includes(tid)
    ) {
      return NextResponse.json(
        { error: "You are not allowed to add records to this tournament." },
        { status: 403 },
      );
    }
    const gid =
      resource === "tournaments" ? (payload.game_id as string | undefined) : undefined;
    if (
      gid &&
      config.allowed_game_ids &&
      config.allowed_game_ids.length > 0 &&
      !config.allowed_game_ids.includes(gid)
    ) {
      return NextResponse.json(
        { error: "You are not allowed to add tournaments for this game." },
        { status: 403 },
      );
    }
  }

  // Prevent sub-admin without `publish` permission from publishing directly
  if (actor.role === "sub_admin") {
    const wantsPublish =
      payload.publish_status === "published" ||
      payload.published === true ||
      (resource === "tournaments" &&
        payload.status !== undefined &&
        payload.status !== "draft");
    if (wantsPublish && area && config?.permissions?.[area]?.publish !== true) {
      return NextResponse.json(
        { error: "You can save drafts, but need 'publish' permission to publish live." },
        { status: 403 },
      );
    }
  }

  // Sub-admin may never edit security/settings/branding through page_content without settings.edit
  if (
    resource === "page_content" &&
    (payload.page_key === "site_settings" ||
      payload.page_key === "site_branding" ||
      payload.page_key === "site-branding") &&
    actor.role === "sub_admin"
  ) {
    const settingsPerm = config?.permissions?.settings?.edit === true;
    if (!settingsPerm) {
      return NextResponse.json(
        { error: "You do not have permission to edit site settings or branding." },
        { status: 403 },
      );
    }
  }
  if (
    resource === "page_content" &&
    payload.page_key === "security_settings" &&
    actor.role !== "admin"
  ) {
    return NextResponse.json(
      { error: "Only a Super Admin can modify security settings." },
      { status: 403 },
    );
  }

  if (resource === "players") {
    const playRole = payload.play_role as string | null | undefined;
    const tags = payload.tags as string[] | undefined;
    const wins = payload.wins as number | undefined;
    delete payload.play_role;
    delete payload.tags;
    delete payload.wins;
    payload.in_game_ids = mergePlayerMeta({}, { play_role: playRole, tags, wins });
    if (payload.email_private === "") payload.email_private = null;
    if (payload.title === "") payload.title = null;
  }

  // Strip null optional values on news/tournaments only if caller didn't supply them
  if (resource === "scores") {
    payload.entered_by_player_id = actor.playerId;
  }
  if (resource === "news") {
    const isPub = payload.publish_status === "published" || payload.published === true;
    payload.published = isPub;
    if (payload.publish_status !== undefined || isPub) {
      payload.publish_status = isPub ? "published" : "draft";
    }
    if (isPub && !payload.published_at) payload.published_at = new Date().toISOString();
  }
  if (resource === "page_content") {
    payload.updated_by_player_id = actor.playerId;
  }
  if (resource === "media_videos") {
    const vid = parseYouTubeVideoId(String(payload.youtube_url ?? ""));
    if (!vid) {
      return NextResponse.json(
        { error: "Only valid HTTPS YouTube links are allowed." },
        { status: 400 },
      );
    }
    payload.youtube_video_id = vid;
  }

  // Ensure score cannot be added to a locked match
  const sb = getServiceSupabase();
  if (resource === "scores" && typeof payload.match_id === "string") {
    const { data: mRow } = await sb
      .from("matches")
      .select("id, results_locked")
      .eq("id", payload.match_id)
      .maybeSingle();
    if (mRow && mRow.results_locked === true) {
      return NextResponse.json(
        { error: "This match's results are locked. Unlock results before adding scores." },
        { status: 409 },
      );
    }
  }

  const runWrite = () => {
    if (resource === "page_content") {
      return sb.from(resource).upsert(payload, { onConflict: "page_key" }).select("*").single();
    }
    if (resource === "home_sections") {
      return sb.from(resource).upsert(payload, { onConflict: "section_key" }).select("*").single();
    }
    if (resource === "legal_pages") {
      return sb.from(resource).upsert(payload, { onConflict: "slug" }).select("*").single();
    }
    return sb.from(resource).insert(payload).select("*").single();
  };

  let { data, error } = await runWrite();
  // One automatic retry on transient PostgREST/network hiccups (empty error code)
  if (
    error &&
    !String(error.code ?? "").trim() &&
    /fetch failed|econnreset|etimedout|socket|network|timeout/i.test(String(error.message ?? ""))
  ) {
    await new Promise((r) => setTimeout(r, 350));
    const retry = await runWrite();
    data = retry.data;
    error = retry.error;
  }
  if (error) {
    const fmt = formatDbError(error, resource);
    return NextResponse.json({ error: fmt.message, code: fmt.code }, { status: fmt.status });
  }

  const createdRaw = data as Record<string, unknown>;
  const created = resource === "players" ? flattenAdminPlayerRow(createdRaw) : createdRaw;
  if (resource === "scores") {
    await sb.from("score_revisions").insert({
      score_id: created.id,
      tournament_id: created.tournament_id,
      match_id: created.match_id,
      team_id: created.team_id,
      before_state: null,
      after_state: created,
      reason: String(payload.adjustment_reason ?? "Initial score entry"),
      changed_by_clerk_id: actor.clerkUserId,
    });
  }

  revalidateForResource(
    resource,
    resource === "players" && typeof created.handle === "string"
      ? created.handle
      : typeof created.slug === "string"
        ? created.slug
        : null,
  );

  await logAdminAudit({
    actor,
    action:
      resource === "page_content" && payload.page_key === "security_settings"
        ? "security_settings_change"
        : "create",
    entityType: resource,
    entityId: typeof created.id === "string" ? created.id : null,
    afterState: created,
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `Created ${resource} record`,
  });

  return NextResponse.json({ data: created }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
