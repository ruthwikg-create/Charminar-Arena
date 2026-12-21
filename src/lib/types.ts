export type PlayerRole = "player" | "admin";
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
  is_sample: boolean;
  created_at: string;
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
