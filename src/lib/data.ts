import { isSupabaseConfigured } from "@/lib/env";
import { getServiceSupabase } from "@/lib/supabase";
import {
  SAMPLE_BADGES,
  SAMPLE_GALLERY,
  SAMPLE_GAMES,
  SAMPLE_MATCHES,
  SAMPLE_NEWS,
  SAMPLE_PAGE_CONTENT,
  SAMPLE_PLAYER_BADGES,
  SAMPLE_PLAYERS,
  SAMPLE_POINTS_RULES,
  SAMPLE_SCORES,
  SAMPLE_TEAMS,
  SAMPLE_TOURNAMENTS,
  SAMPLE_TROPHIES,
} from "@/lib/sample-data";
import { extractPlayerMeta } from "@/lib/player-meta";
import { aggregateLeaderboard, DEFAULT_TIE_BREAK_ORDER, type TieBreakKey } from "@/lib/scoring";
import type {
  Badge,
  GalleryItem,
  Game,
  Match,
  NewsArticle,
  PageContent,
  PlayerBadge,
  PlayerBadgeWithBadge,
  PointsRule,
  PublicPlayer,
  ScoreRecord,
  Team,
  TeamMember,
  Tournament,
  Trophy,
} from "@/lib/types";

export interface CatalogMeta {
  isSampleMode: boolean;
}

export async function getGames(): Promise<{ data: Game[]; meta: CatalogMeta }> {
  if (!isSupabaseConfigured()) {
    return { data: SAMPLE_GAMES, meta: { isSampleMode: true } };
  }
  const sb = getServiceSupabase();
  const { data, error } = await sb
    .from("games")
    .select("*")
    .eq("active", true)
    .order("sort_order", { ascending: true });
  if (error) throw new Error("Failed to load games.");
  return {
    data: ((data ?? []) as Array<Game & { deleted_at?: string | null }>).filter((g) => !g.deleted_at) as Game[],
    meta: { isSampleMode: false },
  };
}

export async function getTournaments(filters?: {
  game?: string;
  mode?: string;
  status?: string;
  q?: string;
  includeDrafts?: boolean;
}): Promise<{ data: Tournament[]; meta: CatalogMeta }> {
  if (!isSupabaseConfigured()) {
    let list = [...SAMPLE_TOURNAMENTS];
    if (filters?.game) list = list.filter((t) => t.game?.slug === filters.game);
    if (filters?.mode) list = list.filter((t) => t.mode === filters.mode);
    if (filters?.status) list = list.filter((t) => t.status === filters.status);
    if (filters?.q) {
      const q = filters.q.toLowerCase();
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.venue_area.toLowerCase().includes(q),
      );
    }
    return { data: list, meta: { isSampleMode: true } };
  }

  const sb = getServiceSupabase();
  let query = sb
    .from("tournaments")
    .select("*, game:games(*), points_rule:points_rules(*)")
    .order("starts_at", { ascending: true });

  if (!filters?.includeDrafts) {
    query = query.neq("status", "draft");
  }
  if (filters?.mode && ["solo", "duo", "squad"].includes(filters.mode)) {
    query = query.eq("mode", filters.mode);
  }
  if (
    filters?.status &&
    ["draft", "registration_open", "closed", "live", "completed", "cancelled"].includes(
      filters.status,
    )
  ) {
    query = query.eq("status", filters.status);
  }

  const { data, error } = await query;
  if (error) throw new Error("Failed to load tournaments.");

  const { data: counts } = await sb.from("tournament_slot_counts").select("*");
  const countMap = new Map<string, { used_slots: number; slots_left: number }>();
  for (const c of counts ?? []) {
    countMap.set(c.tournament_id as string, {
      used_slots: Number(c.used_slots),
      slots_left: Number(c.slots_left),
    });
  }

  let list = (data ?? [])
    .filter((row) => {
      const r = row as { deleted_at?: string | null; is_hidden?: boolean; is_sample?: boolean };
      if (r.deleted_at) return false;
      if (!filters?.includeDrafts && r.is_sample === true) return false;
      if (!filters?.includeDrafts && r.is_hidden === true) return false;
      return true;
    })
    .map((row) => {
      const t = row as Tournament;
      const stats = countMap.get(t.id);
      return {
        ...t,
        used_slots: stats?.used_slots ?? 0,
        slots_left: stats?.slots_left ?? t.max_slots,
      };
    });

  if (filters?.game) {
    list = list.filter((t) => t.game?.slug === filters.game);
  }
  if (filters?.q) {
    const q = filters.q.toLowerCase();
    list = list.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.venue_area.toLowerCase().includes(q),
    );
  }
  return { data: list, meta: { isSampleMode: false } };
}

export async function getTournamentBySlug(slug: string): Promise<{
  tournament: Tournament | null;
  matches: Match[];
  participants: Array<{ id: string; team_name: string; status: string }>;
  meta: CatalogMeta;
}> {
  if (!isSupabaseConfigured()) {
    const tournament = SAMPLE_TOURNAMENTS.find((t) => t.slug === slug) ?? null;
    if (!tournament) {
      return { tournament: null, matches: [], participants: [], meta: { isSampleMode: true } };
    }
    const matches = SAMPLE_MATCHES.filter((m) => m.tournament_id === tournament.id);
    const participants = SAMPLE_TEAMS.slice(0, 4).map((t) => ({
      id: t.id,
      team_name: t.name,
      status: "approved",
    }));
    return { tournament, matches, participants, meta: { isSampleMode: true } };
  }

  const sb = getServiceSupabase();
  const { data: tRow } = await sb
    .from("tournaments")
    .select("*, game:games(*), points_rule:points_rules(*)")
    .eq("slug", slug)
    .neq("status", "draft")
    .maybeSingle();

  if (
    !tRow ||
    (tRow as { deleted_at?: string | null; is_hidden?: boolean; is_sample?: boolean }).deleted_at ||
    (tRow as { is_sample?: boolean }).is_sample === true ||
    (tRow as { is_hidden?: boolean }).is_hidden
  ) {
    return { tournament: null, matches: [], participants: [], meta: { isSampleMode: false } };
  }

  const tournament = tRow as Tournament;
  const [{ data: counts }, { data: matchRows }, { data: regRows }] = await Promise.all([
    sb
      .from("tournament_slot_counts")
      .select("used_slots, slots_left")
      .eq("tournament_id", tournament.id)
      .maybeSingle(),
    sb
      .from("matches")
      .select("*, team_a:teams!matches_team_a_id_fkey(*), team_b:teams!matches_team_b_id_fkey(*)")
      .eq("tournament_id", tournament.id)
      .order("round_number", { ascending: true })
      .order("match_number", { ascending: true }),
    // Explicitly select ONLY public team_name and status — NEVER phone, email, or guardian_name
    sb
      .from("registrations")
      .select("id, team_name, status")
      .eq("tournament_id", tournament.id)
      .in("status", ["approved", "pending"])
      .order("created_at", { ascending: true }),
  ]);

  tournament.used_slots = Number(counts?.used_slots ?? 0);
  tournament.slots_left = Number(counts?.slots_left ?? tournament.max_slots);

  return {
    tournament,
    matches: ((matchRows ?? []) as Array<Match & { deleted_at?: string | null; is_sample?: boolean }>).filter(
      (m) => !m.deleted_at && m.is_sample !== true,
    ) as Match[],
    participants: (regRows ?? []) as Array<{ id: string; team_name: string; status: string }>,
    meta: { isSampleMode: false },
  };
}

export async function getMatches(tournamentId?: string): Promise<{ data: Match[]; meta: CatalogMeta }> {
  if (!isSupabaseConfigured()) {
    const list = tournamentId
      ? SAMPLE_MATCHES.filter((m) => m.tournament_id === tournamentId)
      : SAMPLE_MATCHES;
    return { data: list, meta: { isSampleMode: true } };
  }
  const sb = getServiceSupabase();
  let query = sb
    .from("matches")
    .select(
      "*, tournament:tournaments(id, slug, title, game_id, status, mode, format, game:games(slug, short_name, accent_color)), team_a:teams!matches_team_a_id_fkey(id, name, tag, slug), team_b:teams!matches_team_b_id_fkey(id, name, tag, slug)",
    )
    .order("starts_at", { ascending: true });
  if (tournamentId) {
    query = query.eq("tournament_id", tournamentId);
  }
  const { data, error } = await query;
  if (error) throw new Error("Failed to load matches.");
  return {
    data: ((data ?? []) as Array<Match & { deleted_at?: string | null; is_sample?: boolean }>).filter(
      (m) => !m.deleted_at && m.is_sample !== true,
    ) as Match[],
    meta: { isSampleMode: false },
  };
}

export async function getLeaderboardData(params?: {
  tournamentId?: string;
  gameSlug?: string;
}) {
  if (!isSupabaseConfigured()) {
    let scores = [...SAMPLE_SCORES];
    let tieBreak: TieBreakKey[] = DEFAULT_TIE_BREAK_ORDER;
    if (params?.tournamentId) {
      scores = scores.filter((s) => s.tournament_id === params.tournamentId);
      const t = SAMPLE_TOURNAMENTS.find((x) => x.id === params.tournamentId);
      if (t?.custom_tie_break_order?.length) {
        tieBreak = t.custom_tie_break_order as TieBreakKey[];
      } else if (t?.points_rule?.tie_break_order?.length) {
        tieBreak = t.points_rule.tie_break_order as TieBreakKey[];
      }
    } else if (params?.gameSlug) {
      const gameIds = new Set(
        SAMPLE_TOURNAMENTS.filter((t) => t.game?.slug === params.gameSlug).map((t) => t.id),
      );
      scores = scores.filter((s) => gameIds.has(s.tournament_id));
    }
    const raw = scores.map((s) => ({
      team_id: s.team_id,
      team_name: s.team?.name ?? "Unknown",
      team_tag: s.team?.tag ?? "---",
      placement: s.placement,
      kills: s.kills,
      placement_points: s.placement_points,
      kill_points: s.kill_points,
      total_points: s.total_points,
    }));
    return {
      rows: aggregateLeaderboard(raw, tieBreak),
      tieBreakOrder: tieBreak,
      meta: { isSampleMode: true },
    };
  }

  const sb = getServiceSupabase();
  let query = sb
    .from("scores")
    .select(
      "*, team:teams(id, name, tag), tournament:tournaments(id, game_id, custom_tie_break_order, points_rule:points_rules(tie_break_order), game:games(slug))",
    );
  if (params?.tournamentId) {
    query = query.eq("tournament_id", params.tournamentId);
  }
  const { data, error } = await query;
  if (error) throw new Error("Failed to load scores.");

  type ScoreWithJoin = ScoreRecord & {
    tournament?: {
      custom_tie_break_order?: string[] | null;
      points_rule?: { tie_break_order?: string[] } | null;
      game?: { slug?: string } | null;
    } | null;
  };

  let filtered = ((data ?? []) as Array<ScoreWithJoin & { deleted_at?: string | null; is_published?: boolean }>).filter(
    (s) => !s.deleted_at && s.is_published !== false,
  ) as ScoreWithJoin[];
  if (params?.gameSlug) {
    filtered = filtered.filter((s) => s.tournament?.game?.slug === params.gameSlug);
  }

  let tieBreak: TieBreakKey[] = DEFAULT_TIE_BREAK_ORDER;
  if (params?.tournamentId && filtered[0]?.tournament) {
    const t = filtered[0].tournament;
    if (t.custom_tie_break_order?.length) {
      tieBreak = t.custom_tie_break_order as TieBreakKey[];
    } else if (t.points_rule?.tie_break_order?.length) {
      tieBreak = t.points_rule.tie_break_order as TieBreakKey[];
    }
  }

  const raw = filtered.map((s) => ({
    team_id: s.team_id,
    team_name: s.team?.name ?? "Unknown",
    team_tag: s.team?.tag ?? "---",
    placement: s.placement,
    kills: s.kills,
    placement_points: Number(s.placement_points),
    kill_points: Number(s.kill_points),
    total_points: Number(s.total_points),
  }));

  return {
    rows: aggregateLeaderboard(raw, tieBreak),
    tieBreakOrder: tieBreak,
    meta: { isSampleMode: false },
  };
}

export async function getTeams(): Promise<{ data: Team[]; meta: CatalogMeta }> {
  if (!isSupabaseConfigured()) {
    return { data: SAMPLE_TEAMS, meta: { isSampleMode: true } };
  }
  const sb = getServiceSupabase();
  const { data, error } = await sb.from("teams").select("*").order("name", { ascending: true });
  if (error) throw new Error("Failed to load teams.");
  return {
    data: ((data ?? []) as Array<Team & { deleted_at?: string | null; is_sample?: boolean }>).filter(
      (t) => !t.deleted_at && t.is_sample !== true,
    ) as Team[],
    meta: { isSampleMode: false },
  };
}

export async function getTeamBySlug(slug: string): Promise<{
  team: Team | null;
  members: TeamMember[];
  scores: ScoreRecord[];
  meta: CatalogMeta;
}> {
  if (!isSupabaseConfigured()) {
    const team = SAMPLE_TEAMS.find((t) => t.slug === slug) ?? null;
    if (!team) return { team: null, members: [], scores: [], meta: { isSampleMode: true } };
    const scores = SAMPLE_SCORES.filter((s) => s.team_id === team.id);
    const members: TeamMember[] = SAMPLE_PLAYERS.filter(
      (p) => p.id === team.captain_player_id,
    ).map((p) => ({
      id: `tm-${p.id}`,
      team_id: team.id,
      player_id: p.id,
      in_game_name: p.display_name,
      in_game_id: "SAMPLE-ID",
      role: "captain",
      player: p,
    }));
    return { team, members, scores, meta: { isSampleMode: true } };
  }

  const sb = getServiceSupabase();
  const { data: team } = await sb.from("teams").select("*").eq("slug", slug).maybeSingle();
  if (!team) return { team: null, members: [], scores: [], meta: { isSampleMode: false } };

  const [{ data: memberRows }, { data: scoreRows }] = await Promise.all([
    sb
      .from("team_members")
      .select("*, player:public_players(*)")
      .eq("team_id", team.id),
    sb
      .from("scores")
      .select("*, match:matches(title, map_name, starts_at)")
      .eq("team_id", team.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  return {
    team: team as Team,
    members: (memberRows ?? []) as TeamMember[],
    scores: (scoreRows ?? []) as ScoreRecord[],
    meta: { isSampleMode: false },
  };
}

export async function getPublicPlayers(): Promise<{ data: PublicPlayer[]; meta: CatalogMeta }> {
  if (!isSupabaseConfigured()) {
    return { data: SAMPLE_PLAYERS, meta: { isSampleMode: true } };
  }
  const sb = getServiceSupabase();
  // Uses safe public_players view (NO phone, email, guardian_name), then enriches
  // ONLY sanitized non-PII esports metadata (`play_role`, `tags`, `wins`).
  const { data, error } = await sb
    .from("public_players")
    .select("*")
    .order("display_name", { ascending: true });
  if (error) throw new Error("Failed to load players.");
  const rows = (data ?? []) as PublicPlayer[];
  if (rows.length === 0) return { data: [], meta: { isSampleMode: false } };
  const ids = rows.map((p) => p.id);
  const { data: metaRows } = await sb
    .from("players")
    .select("id, in_game_ids")
    .in("id", ids)
    .is("deleted_at", null);
  const metaMap = new Map<string, ReturnType<typeof extractPlayerMeta>>();
  for (const m of (metaRows ?? []) as Array<{ id: string; in_game_ids: unknown }>) {
    metaMap.set(m.id, extractPlayerMeta(m.in_game_ids));
  }
  const enriched = rows.map((p) => {
    const meta = metaMap.get(p.id);
    return {
      ...p,
      play_role: meta?.play_role ?? null,
      tags: meta?.tags ?? [],
      wins: meta?.wins ?? 0,
    };
  });
  return { data: enriched, meta: { isSampleMode: false } };
}

export async function getPublicPlayerByHandle(handle: string): Promise<{
  player: PublicPlayer | null;
  teams: Team[];
  meta: CatalogMeta;
}> {
  if (!isSupabaseConfigured()) {
    const player = SAMPLE_PLAYERS.find((p) => p.handle === handle) ?? null;
    if (!player) return { player: null, teams: [], meta: { isSampleMode: true } };
    const teams = SAMPLE_TEAMS.filter((t) => t.captain_player_id === player.id);
    return { player, teams, meta: { isSampleMode: true } };
  }
  const sb = getServiceSupabase();
  const { data: player } = await sb
    .from("public_players")
    .select("*")
    .eq("handle", handle)
    .maybeSingle();
  if (!player) return { player: null, teams: [], meta: { isSampleMode: false } };

  const [{ data: memberships }, { data: metaRow }] = await Promise.all([
    sb
      .from("team_members")
      .select("team:teams(*)")
      .eq("player_id", player.id),
    sb
      .from("players")
      .select("in_game_ids")
      .eq("id", player.id)
      .is("deleted_at", null)
      .maybeSingle(),
  ]);
  const teams = (memberships ?? [])
    .map((m) => (m as unknown as { team: (Team & { deleted_at?: string | null; is_sample?: boolean }) | null }).team)
    .filter((t): t is Team => Boolean(t && !t.deleted_at && t.is_sample !== true));
  const meta = extractPlayerMeta(metaRow?.in_game_ids);

  return {
    player: {
      ...(player as PublicPlayer),
      play_role: meta.play_role,
      tags: meta.tags,
      wins: meta.wins,
    },
    teams,
    meta: { isSampleMode: false },
  };
}

/** Team IDs the given player belongs to (used to tag "Your team" on the public leaderboard). */
export async function getTeamIdsForPlayer(playerId: string): Promise<string[]> {
  if (!isSupabaseConfigured()) {
    return SAMPLE_TEAMS.filter((t) => t.captain_player_id === playerId).map((t) => t.id);
  }
  const sb = getServiceSupabase();
  const { data } = await sb.from("team_members").select("team_id").eq("player_id", playerId);
  return (data ?? []).map((m) => (m as { team_id: string }).team_id);
}

/**
 * A trophy is publicly visible when the admin published & enabled it and the
 * owner has not hidden it from their showcase.
 */
const PUBLIC_TROPHY_FILTER = (t: Trophy) =>
  t.is_visible !== false && t.publish_status !== "draft" && t.hidden_by_player !== true;

/** Admin visibility/publish gate that applies to the owner's showcase picker too. */
const TROPHY_AWARDED_FILTER = (t: Trophy) =>
  t.is_visible !== false && t.publish_status !== "draft";

/** Owner-preferred order (falls back to the admin order when not reordered). */
const trophyOrder = (a: Trophy, b: Trophy) =>
  (a.player_sort ?? a.sort_order) - (b.player_sort ?? b.sort_order);

/**
 * Trophies awarded to a player, ordered for the profile cabinet. Pass
 * `includeHidden` for the owner so their showcase picker can show toggles for
 * trophies they have hidden.
 */
export async function getTrophiesForPlayer(
  playerId: string,
  includeHidden = false,
): Promise<Trophy[]> {
  const keep = includeHidden ? TROPHY_AWARDED_FILTER : PUBLIC_TROPHY_FILTER;
  if (!isSupabaseConfigured()) {
    return SAMPLE_TROPHIES.filter((t) => t.player_id === playerId && keep(t)).sort(trophyOrder);
  }
  const sb = getServiceSupabase();
  const { data } = await sb
    .from("trophies")
    .select("*")
    .eq("player_id", playerId)
    .is("deleted_at", null);
  return ((data ?? []) as Trophy[]).filter(keep).sort(trophyOrder);
}

/** Trophies awarded to a team, ordered for the profile cabinet. */
export async function getTrophiesForTeam(teamId: string): Promise<Trophy[]> {
  if (!isSupabaseConfigured()) {
    return SAMPLE_TROPHIES.filter((t) => t.team_id === teamId && PUBLIC_TROPHY_FILTER(t)).sort(
      trophyOrder,
    );
  }
  const sb = getServiceSupabase();
  const { data } = await sb
    .from("trophies")
    .select("*")
    .eq("team_id", teamId)
    .is("deleted_at", null);
  return ((data ?? []) as Trophy[]).filter(PUBLIC_TROPHY_FILTER).sort(trophyOrder);
}

/** Bulk-load public player trophies grouped by player id (avoids N+1 on the directory). */
export async function getTrophiesForPlayers(
  playerIds: string[],
): Promise<Record<string, Trophy[]>> {
  const grouped: Record<string, Trophy[]> = {};
  if (playerIds.length === 0) return grouped;
  const collect = (list: Trophy[]) => {
    for (const t of list) {
      if (!t.player_id) continue;
      (grouped[t.player_id] ??= []).push(t);
    }
    return grouped;
  };
  if (!isSupabaseConfigured()) {
    return collect(
      SAMPLE_TROPHIES.filter(
        (t) => t.player_id && playerIds.includes(t.player_id) && PUBLIC_TROPHY_FILTER(t),
      ).sort(trophyOrder),
    );
  }
  const sb = getServiceSupabase();
  const { data } = await sb
    .from("trophies")
    .select("*")
    .in("player_id", playerIds)
    .is("deleted_at", null);
  return collect(((data ?? []) as Trophy[]).filter(PUBLIC_TROPHY_FILTER).sort(trophyOrder));
}

/** Join granted badges to their catalog rows and order them for display. */
function joinBadges(grants: PlayerBadge[], catalog: Badge[]): PlayerBadgeWithBadge[] {
  const byId = new Map(catalog.map((b) => [b.id, b]));
  const out: PlayerBadgeWithBadge[] = [];
  for (const g of grants) {
    const badge = byId.get(g.badge_id);
    if (badge) out.push({ ...g, badge });
  }
  return out.sort((a, b) => a.sort_order - b.sort_order);
}

/**
 * Badges granted to a player. Pass `includeHidden` for the owner so their
 * profile editor can show a show/hide toggle for every badge they were awarded.
 * Only admin-granted rows are ever returned — players cannot create badges.
 */
export async function getBadgesForPlayer(
  playerId: string,
  includeHidden = false,
): Promise<PlayerBadgeWithBadge[]> {
  if (!isSupabaseConfigured()) {
    const grants = SAMPLE_PLAYER_BADGES.filter(
      (g) => g.player_id === playerId && (includeHidden || g.is_visible),
    );
    return joinBadges(
      grants,
      SAMPLE_BADGES.filter((b) => b.is_active),
    );
  }
  const sb = getServiceSupabase();
  let grantQuery = sb
    .from("player_badges")
    .select("*")
    .eq("player_id", playerId)
    .is("deleted_at", null);
  if (!includeHidden) grantQuery = grantQuery.eq("is_visible", true);
  const { data: grants } = await grantQuery;
  const badgeIds = [...new Set(((grants ?? []) as PlayerBadge[]).map((g) => g.badge_id))];
  if (badgeIds.length === 0) return [];
  const { data: badges } = await sb
    .from("badges")
    .select("*")
    .in("id", badgeIds)
    .eq("is_active", true)
    .is("deleted_at", null);
  return joinBadges((grants ?? []) as PlayerBadge[], (badges ?? []) as Badge[]);
}

/** Bulk-load visible badges grouped by player id (avoids N+1 on the directory). */
export async function getBadgesForPlayers(
  playerIds: string[],
): Promise<Record<string, PlayerBadgeWithBadge[]>> {
  const grouped: Record<string, PlayerBadgeWithBadge[]> = {};
  if (playerIds.length === 0) return grouped;
  const collect = (list: PlayerBadgeWithBadge[]) => {
    for (const j of list) (grouped[j.player_id] ??= []).push(j);
    return grouped;
  };
  if (!isSupabaseConfigured()) {
    const grants = SAMPLE_PLAYER_BADGES.filter(
      (g) => g.is_visible && playerIds.includes(g.player_id),
    );
    return collect(
      joinBadges(
        grants,
        SAMPLE_BADGES.filter((b) => b.is_active),
      ),
    );
  }
  const sb = getServiceSupabase();
  const { data: grants } = await sb
    .from("player_badges")
    .select("*")
    .in("player_id", playerIds)
    .eq("is_visible", true)
    .is("deleted_at", null);
  const badgeIds = [...new Set(((grants ?? []) as PlayerBadge[]).map((g) => g.badge_id))];
  if (badgeIds.length === 0) return grouped;
  const { data: badges } = await sb
    .from("badges")
    .select("*")
    .in("id", badgeIds)
    .eq("is_active", true)
    .is("deleted_at", null);
  return collect(joinBadges((grants ?? []) as PlayerBadge[], (badges ?? []) as Badge[]));
}

export async function getNews(includeDrafts = false): Promise<{
  data: NewsArticle[];
  meta: CatalogMeta;
}> {
  if (!isSupabaseConfigured()) {
    const filtered = includeDrafts
      ? SAMPLE_NEWS
      : SAMPLE_NEWS.filter((n) => n.published !== false && n.is_visible !== false);
    return { data: filtered, meta: { isSampleMode: true } };
  }
  const sb = getServiceSupabase();
  let query = sb.from("news").select("*").order("published_at", { ascending: false });
  if (!includeDrafts) query = query.eq("published", true);
  const { data, error } = await query;
  if (error) throw new Error("Failed to load news.");
  let list = (data ?? []) as Array<NewsArticle & { deleted_at?: string | null; is_sample?: boolean }>;
  list = list.filter((n) => !n.deleted_at && (includeDrafts || n.is_sample !== true));
  if (!includeDrafts) {
    // Filter safely in memory so queries work both before and after 0003_esports_portal.sql
    list = list.filter((n) => n.is_visible !== false && n.publish_status !== "draft");
  }
  return { data: list as NewsArticle[], meta: { isSampleMode: false } };
}

export async function getNewsBySlug(
  slug: string,
  includeDrafts = false,
): Promise<{
  article: NewsArticle | null;
  meta: CatalogMeta;
}> {
  if (!isSupabaseConfigured()) {
    const found = SAMPLE_NEWS.find((n) => n.slug === slug) ?? null;
    return {
      article: found && (includeDrafts || found.is_visible !== false) ? found : null,
      meta: { isSampleMode: true },
    };
  }
  const sb = getServiceSupabase();
  let query = sb.from("news").select("*").eq("slug", slug);
  if (!includeDrafts) query = query.eq("published", true);
  const { data } = await query.maybeSingle();
  const article = (data as NewsArticle | null) ?? null;
  if (
    article &&
    !includeDrafts &&
    (article.is_visible === false || article.publish_status === "draft")
  ) {
    return { article: null, meta: { isSampleMode: false } };
  }
  return { article, meta: { isSampleMode: false } };
}

export async function getGallery(): Promise<{ data: GalleryItem[]; meta: CatalogMeta }> {
  if (!isSupabaseConfigured()) {
    return { data: SAMPLE_GALLERY, meta: { isSampleMode: true } };
  }
  const sb = getServiceSupabase();
  const { data, error } = await sb
    .from("gallery")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error) throw new Error("Failed to load gallery.");
  return {
    data: ((data ?? []) as Array<GalleryItem & { deleted_at?: string | null; is_sample?: boolean }>).filter(
      (g) => !g.deleted_at && g.is_sample !== true,
    ) as GalleryItem[],
    meta: { isSampleMode: false },
  };
}

export async function getPageContent(pageKey: string): Promise<{
  content: PageContent | null;
  meta: CatalogMeta;
}> {
  if (!isSupabaseConfigured()) {
    return { content: SAMPLE_PAGE_CONTENT[pageKey] ?? null, meta: { isSampleMode: true } };
  }
  const sb = getServiceSupabase();
  const { data } = await sb
    .from("page_content")
    .select("*")
    .eq("page_key", pageKey)
    .maybeSingle();
  return {
    content: (data as PageContent | null) ?? SAMPLE_PAGE_CONTENT[pageKey] ?? null,
    meta: { isSampleMode: false },
  };
}

export async function getPointsRules(): Promise<{ data: PointsRule[]; meta: CatalogMeta }> {
  if (!isSupabaseConfigured()) {
    return { data: SAMPLE_POINTS_RULES, meta: { isSampleMode: true } };
  }
  const sb = getServiceSupabase();
  const { data, error } = await sb.from("points_rules").select("*").order("name");
  if (error) throw new Error("Failed to load points rules.");
  return { data: (data ?? []) as PointsRule[], meta: { isSampleMode: false } };
}
