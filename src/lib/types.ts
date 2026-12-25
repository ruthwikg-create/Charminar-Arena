export type PlayerRole = "player" | "sub_admin" | "admin";

export interface StaffMember {
  id: string;
  email: string;
  displayName: string;
  username: string | null;
  imageUrl: string | null;
  role: PlayerRole;
  isEnvAdmin: boolean;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  lastSignInAt: number | null;
  createdAt: number;
}
export type GameMode = "solo" | "duo" | "squad";
export type TournamentStatus =
  | "draft"
  | "registration_open"
  | "closed"
  | "live"
  | "completed"
  | "cancelled";
export type TournamentFormat = "battle_royale" | "single_elimination" | "hybrid";
export type VenueType = "online" | "lan" | "hybrid";
export type RegistrationStatus = "pending" | "approved" | "rejected" | "waitlisted" | "withdrawn";
export type MatchStatus = "scheduled" | "live" | "completed" | "cancelled";

export interface Game {
  id: string;
  slug: string;
  name: string;
  short_name: string;
  description: string;
  minaret_index: number;
  accent_color: string;
  modes: GameMode[];
  icon_url: string | null;
  active: boolean;
  sort_order: number;
  is_sample: boolean;
}

export interface PublicPlayer {
  id: string;
  handle: string;
  display_name: string;
  avatar_url: string | null;
  bio: string;
  primary_game_id: string | null;
  in_game_name: string | null;
  in_game_id: string | null;
  kills: number;
  deaths: number;
  matches_played: number;
  instagram_url: string | null;
  youtube_url: string | null;
  x_url: string | null;
  discord_handle: string | null;
  twitch_url: string | null;
  signature: string | null;
  signature_url: string | null;
  card_theme: string;
  signature_font: string;
  /** Admin/special title slug (see lib/titles.ts) or custom admin-assigned title. */
  title: string | null;
  /** Player-editable in-game esports role (stored safely in `players.in_game_ids`). */
  play_role?: string | null;
  /** Admin-managed custom player tags (stored safely in `players.in_game_ids`). */
  tags?: string[];
  /** Admin-managed career wins (stored safely in `players.in_game_ids`). */
  wins?: number;
  is_sample: boolean;
  created_at: string;
}

export interface Trophy {
  id: string;
  player_id: string | null;
  team_id: string | null;
  title: string;
  reason: string;
  icon_key: string;
  count: number;
  sort_order: number;
  is_visible: boolean;
  /** Player-owned: hidden from public view by the owner (admin still awarded it). */
  hidden_by_player: boolean;
  /** Player-owned showcase ordering; falls back to `sort_order` when null. */
  player_sort: number | null;
  publish_status: PublishStatus;
  is_sample: boolean;
  created_at?: string;
}

export type BadgeCategory = "role" | "weapon" | "achievement" | "custom";

/** Admin-managed badge / role definition in the shared catalog. */
export interface Badge {
  id: string;
  slug: string;
  label: string;
  description: string;
  category: BadgeCategory;
  icon_key: string;
  tone: string;
  is_active: boolean;
  sort_order: number;
  is_sample: boolean;
  created_at?: string;
}

/** A badge granted to a player. Admin grants/revokes; the player only toggles visibility. */
export interface PlayerBadge {
  id: string;
  player_id: string;
  badge_id: string;
  is_visible: boolean;
  sort_order: number;
  awarded_by: string | null;
  is_sample: boolean;
  created_at?: string;
}

/** A granted badge joined with its catalog definition for rendering. */
export interface PlayerBadgeWithBadge extends PlayerBadge {
  badge: Badge;
}

export interface Team {
  id: string;
  slug: string;
  name: string;
  tag: string;
  logo_url: string | null;
  captain_player_id: string | null;
  primary_game_id: string | null;
  region: string;
  bio: string;
  is_sample: boolean;
  created_at: string;
}

export interface TeamMember {
  id: string;
  team_id: string;
  player_id: string;
  in_game_name: string;
  in_game_id: string;
  role: "captain" | "member" | "sub";
  player?: PublicPlayer;
}

export interface PointsRule {
  id: string;
  name: string;
  game_id: string | null;
  mode: GameMode | null;
  placement_points: Record<string, number>;
  kill_points: number;
  tie_break_order: string[];
  is_default: boolean;
  is_sample: boolean;
}

export interface PrizeItem {
  place: string;
  reward: string;
}

export interface Tournament {
  id: string;
  slug: string;
  title: string;
  game_id: string;
  mode: GameMode;
  status: TournamentStatus;
  format: TournamentFormat;
  description: string;
  rules_md: string;
  eligibility_md: string;
  prize_pool_text: string;
  prize_breakdown: PrizeItem[];
  entry_fee: number;
  venue_type: VenueType;
  venue_area: string;
  banner_url: string | null;
  max_slots: number;
  used_slots?: number;
  slots_left?: number;
  registration_opens_at: string | null;
  registration_closes_at: string | null;
  starts_at: string;
  ends_at: string | null;
  points_rule_id: string | null;
  custom_placement_points: Record<string, number> | null;
  custom_kill_points: number | null;
  custom_tie_break_order: string[] | null;
  closed_reason: string | null;
  season_id?: string | null;
  series_name?: string;
  stage_label?: string;
  is_featured?: boolean;
  sort_order?: number;
  is_sample: boolean;
  game?: Game;
  points_rule?: PointsRule | null;
}

export interface Match {
  id: string;
  tournament_id: string;
  title: string;
  stage: string;
  round_number: number;
  match_number: number;
  map_name: string | null;
  mode: GameMode;
  status: MatchStatus;
  starts_at: string;
  team_a_id: string | null;
  team_b_id: string | null;
  team_a_score: number | null;
  team_b_score: number | null;
  winner_team_id: string | null;
  next_match_id: string | null;
  next_match_slot: "a" | "b" | null;
  room_released: boolean;
  room_released_at: string | null;
  stream_url: string | null;
  is_sample: boolean;
  tournament?: Tournament;
  team_a?: Team | null;
  team_b?: Team | null;
}

export interface Registration {
  id: string;
  tournament_id: string;
  team_id: string | null;
  team_name: string;
  captain_player_id: string;
  captain_ign: string;
  captain_in_game_id: string;
  status: RegistrationStatus;
  is_minor_declared: boolean;
  guardian_consent: boolean;
  guardian_name?: string | null;
  accepted_rules_at: string;
  review_note: string | null;
  is_sample: boolean;
  created_at: string;
  tournament?: Tournament;
  players?: RegistrationPlayer[];
}

export interface RegistrationPlayer {
  id: string;
  registration_id: string;
  tournament_id: string;
  player_id: string | null;
  in_game_name: string;
  in_game_id: string;
  is_captain: boolean;
  is_active: boolean;
}

export interface ScoreRecord {
  id: string;
  tournament_id: string;
  match_id: string;
  team_id: string;
  placement: number;
  kills: number;
  bonus_points: number;
  penalty_points: number;
  placement_points: number;
  kill_points: number;
  total_points: number;
  notes: string | null;
  is_sample: boolean;
  team?: Team;
  match?: Match;
}

export interface NewsArticle {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body_md: string;
  cover_url: string | null;
  category: string;
  published: boolean;
  published_at: string | null;
  author_name: string;
  is_featured?: boolean;
  is_visible?: boolean;
  sort_order?: number;
  publish_status?: PublishStatus;
  related_tags?: string[];
  is_sample: boolean;
}

export interface GalleryItem {
  id: string;
  album_slug: string;
  album_title: string;
  tournament_id: string | null;
  title: string;
  caption: string;
  image_url: string;
  thumb_url: string | null;
  alt_text: string;
  sort_order: number;
  is_sample: boolean;
}

export interface PageContent {
  id: string;
  page_key: string;
  title: string;
  subtitle: string;
  body: Record<string, unknown>;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor_clerk_id: string;
  actor_player_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  before_state: Record<string, unknown> | null;
  after_state: Record<string, unknown> | null;
  created_at: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  status: "new" | "read" | "replied" | "archived";
  created_at: string;
}

export type PublishStatus = "draft" | "published";

export interface Season {
  id: string;
  slug: string;
  name: string;
  description: string;
  start_date: string | null;
  end_date: string | null;
  is_active: boolean;
  sort_order: number;
  is_visible: boolean;
  publish_status: PublishStatus;
  is_sample: boolean;
}

export interface HomeBanner {
  id: string;
  eyebrow: string;
  headline: string;
  subheadline: string;
  image_url: string;
  link_url: string | null;
  cta_label: string;
  cta_url: string;
  secondary_cta_label: string | null;
  secondary_cta_url: string | null;
  sort_order: number;
  is_visible: boolean;
  publish_status: PublishStatus;
  is_sample: boolean;
}

export interface HomeSection {
  id: string;
  section_key: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  cta_label: string | null;
  cta_href: string | null;
  sort_order: number;
  is_visible: boolean;
  publish_status: PublishStatus;
  config: Record<string, unknown>;
}

export interface PartnerItem {
  id: string;
  name: string;
  kind: "partner_team" | "sponsor";
  logo_url: string | null;
  badge_text: string;
  link_url: string | null;
  team_id: string | null;
  sort_order: number;
  is_visible: boolean;
  publish_status: PublishStatus;
  is_sample: boolean;
}

export interface SeasonStanding {
  id: string;
  season_id: string | null;
  game_id: string | null;
  series_name: string;
  team_id: string | null;
  team_name: string;
  team_tag: string;
  season_points: number;
  matches_played: number;
  wins: number;
  kills: number;
  sort_order: number;
  is_visible: boolean;
  publish_status: PublishStatus;
  is_sample: boolean;
}

export interface MediaVideo {
  id: string;
  title: string;
  description: string;
  youtube_url: string;
  youtube_video_id: string;
  game_id: string | null;
  tournament_id: string | null;
  category: string;
  published_at: string;
  sort_order: number;
  is_visible: boolean;
  publish_status: PublishStatus;
  is_sample: boolean;
}

export interface SocialLink {
  id: string;
  platform: string;
  label: string;
  handle: string;
  url: string;
  sort_order: number;
  is_visible: boolean;
  publish_status: PublishStatus;
}

export interface SocialPost {
  id: string;
  platform: string;
  author_handle: string;
  caption: string;
  image_url: string | null;
  post_url: string;
  posted_at: string;
  sort_order: number;
  is_visible: boolean;
  publish_status: PublishStatus;
  is_sample: boolean;
}

export interface SiteNavItem {
  id: string;
  location: "header" | "footer_arena" | "footer_legal" | "header_cta";
  label: string;
  href: string;
  sort_order: number;
  is_visible: boolean;
  publish_status: PublishStatus;
}

export interface LegalPage {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  body_md: string;
  effective_date: string;
  sort_order: number;
  is_visible: boolean;
  publish_status: PublishStatus;
}

export interface SponsorAd {
  id: string;
  title: string;
  label: "Sponsored" | "Ad";
  copy_text: string;
  link_url: string;
  image_url: string | null;
  cta_text: string;
  placement: "marquee" | "banner";
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  sort_order: number;
  impressions: number;
  clicks: number;
  deleted_at?: string | null;
}
