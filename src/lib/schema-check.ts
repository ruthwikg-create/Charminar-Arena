import { getServiceSupabase } from "@/lib/supabase";
import { isSupabaseConfigured } from "@/lib/env";

export const REQUIRED_TABLES = [
  "games",
  "tournaments",
  "matches",
  "scores",
  "points_rules",
  "teams",
  "team_members",
  "players",
  "registrations",
  "registration_players",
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
  "player_suspensions",
  "tournament_room_secrets",
  "match_room_secrets",
  "score_revisions",
  "staff_permissions",
  "email_jobs",
] as const;

export const REQUIRED_COLUMNS: Record<string, readonly string[]> = {
  tournaments: [
    "season_id",
    "series_name",
    "stage_label",
    "is_featured",
    "sort_order",
    "waitlist_enabled",
    "is_hidden",
    "is_postponed",
    "results_locked",
    "results_published",
    "room_released",
    "room_revision",
    "deleted_at",
  ],
  matches: [
    "room_release_at",
    "room_revision",
    "room_rules_reminder",
    "results_locked",
    "results_published",
    "deleted_at",
  ],
  match_room_secrets: ["room_revision", "release_at", "rules_reminder", "delivery_mode"],
  scores: ["adjustment_reason", "is_locked", "is_published", "deleted_at"],
  players: [
    "is_suspended",
    "is_permanent_ban",
    "suspended_until",
    "suspension_reason",
    "deleted_at",
    "in_game_name",
    "in_game_id",
    "kills",
    "deaths",
    "matches_played",
    "instagram_url",
    "youtube_url",
    "x_url",
    "discord_handle",
    "twitch_url",
    "signature",
    "card_theme",
    "signature_font",
    "signature_url",
    "title",
  ],
  teams: [
    "is_suspended",
    "suspended_until",
    "suspension_reason",
    "merged_into_team_id",
    "deleted_at",
  ],
  registrations: [
    "checked_in_at",
    "checked_in_by",
    "disqualified_at",
    "disqualified_reason",
    "deleted_at",
  ],
  news: [
    "is_featured",
    "is_visible",
    "sort_order",
    "publish_status",
    "related_tags",
    "deleted_at",
  ],
  audit_logs: ["actor_role", "ip_address", "user_agent", "is_sensitive", "summary"],
  page_content: ["page_key", "title", "subtitle", "body", "updated_by_player_id", "updated_at"],
  home_banners: ["deleted_at", "publish_status", "is_visible", "sort_order"],
  home_sections: ["deleted_at", "publish_status", "is_visible", "sort_order"],
  trophies: [
    "player_id",
    "team_id",
    "icon_key",
    "count",
    "sort_order",
    "is_visible",
    "hidden_by_player",
    "player_sort",
    "publish_status",
    "deleted_at",
  ],
  badges: [
    "slug",
    "label",
    "description",
    "category",
    "icon_key",
    "tone",
    "is_active",
    "sort_order",
    "deleted_at",
  ],
  player_badges: ["player_id", "badge_id", "is_visible", "sort_order", "deleted_at"],
};

export interface SchemaStatusReport {
  configured: boolean;
  ready: boolean;
  missingTables: string[];
  missingColumns: Record<string, string[]>;
  checkedAt: string;
}

/**
 * Checks live Supabase schema health (tables + columns required for all Admin tabs).
 * Never exposes secrets or raw SQL errors.
 */
export async function checkSupabaseSchema(): Promise<SchemaStatusReport> {
  const checkedAt = new Date().toISOString();
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      ready: false,
      missingTables: [],
      missingColumns: {},
      checkedAt,
    };
  }

  const sb = getServiceSupabase();
  const missingTables: string[] = [];
  const missingColumns: Record<string, string[]> = {};

  await Promise.all(
    REQUIRED_TABLES.map(async (table) => {
      const cols = REQUIRED_COLUMNS[table];
      const { error } = await sb.from(table).select("id", { head: true, count: "exact" }).limit(0);
      if (error && (error.code === "PGRST205" || error.code === "42P01")) {
        missingTables.push(table);
        return;
      }
      if (!error && cols?.length) {
        // Probe all expected columns in one cheap query first
        const colRes = await sb.from(table).select(cols.join(",")).limit(0);
        if (colRes.error) {
          const tableMissing: string[] = [];
          await Promise.all(
            cols.map(async (c) => {
              const one = await sb.from(table).select(c).limit(0);
              if (one.error && (one.error.code === "PGRST204" || one.error.code === "42703")) {
                tableMissing.push(c);
              }
            }),
          );
          if (tableMissing.length > 0) {
            missingColumns[table] = tableMissing.sort();
          }
        }
      }
    }),
  );

  missingTables.sort();
  return {
    configured: true,
    ready: missingTables.length === 0 && Object.keys(missingColumns).length === 0,
    missingTables,
    missingColumns,
    checkedAt,
  };
}
