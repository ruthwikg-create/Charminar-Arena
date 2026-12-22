-- ============================================================================
-- CHARMINAR ARENA — ALL-IN-ONE IDEMPOTENT SUPABASE SETUP
-- ============================================================================
-- AUTO-GENERATED FILE — DO NOT EDIT BY HAND.
-- Regenerate after changing any migration with: npm run db:build
--
-- Includes (dependency-safe order):
--   0001_init.sql                           Core schema: tables, enums, functions, triggers, RLS
--   0002_seed_sample.sql                    Sample core catalog data (is_sample = true)
--   0003_esports_portal.sql                 CMS portal tables (seasons, banners, home, legal...)
--   0005_admin_rbac_rooms_email_audit.sql   Admin RBAC, rooms, email queue, audit log
--   0006_sponsor_ads.sql                    Sponsor / ads strip
--   0004_seed_portal.sql                    Sample portal data (is_sample = true)
--
-- SAFE TO RUN MULTIPLE TIMES: never drops tables and never deletes data.
-- Paste this entire file into the Supabase SQL Editor and click Run once.
-- ============================================================================


-- ============================================================================
-- SOURCE: 0001_init.sql
-- ============================================================================

-- ============================================================================
-- CHARMINAR ARENA — Database Schema, Integrity Constraints, Triggers & RLS
-- ============================================================================
-- All tables enable and force Row Level Security (RLS) with deny-by-default.
-- Application server routes/actions authenticate users via Clerk, verify role
-- and ownership server-side, and use SUPABASE_SERVICE_ROLE_KEY strictly on the
-- server. Direct anon/client access exposes only public non-sensitive catalog
-- records. Private phone/email fields, registrations, room credentials,
-- contact messages, audit logs, and deletion requests are never publicly readable.

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Enums
-- ----------------------------------------------------------------------------
do $$ begin
  create type public.player_role as enum ('player', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.game_mode as enum ('solo', 'duo', 'squad');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.tournament_status as enum (
    'draft', 'registration_open', 'closed', 'live', 'completed', 'cancelled'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.tournament_format as enum (
    'battle_royale', 'single_elimination', 'hybrid'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.venue_type as enum ('online', 'lan', 'hybrid');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.registration_status as enum (
    'pending', 'approved', 'rejected', 'waitlisted', 'withdrawn'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.match_status as enum (
    'scheduled', 'live', 'completed', 'cancelled'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.team_member_role as enum ('captain', 'member', 'sub');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.contact_status as enum ('new', 'read', 'replied', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.deletion_status as enum ('pending', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- Updated-at trigger helper
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. Games
-- ----------------------------------------------------------------------------
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  short_name text not null,
  description text not null default '',
  minaret_index int not null check (minaret_index between 0 and 3),
  accent_color text not null default '#12A594',
  modes public.game_mode[] not null default array['solo','duo','squad']::public.game_mode[],
  icon_url text,
  active boolean not null default true,
  sort_order int not null default 0,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_games_updated_at on public.games;
create trigger trg_games_updated_at before update on public.games
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. Players (private contact fields stored here, NEVER selected publicly)
-- ----------------------------------------------------------------------------
create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  clerk_user_id text unique,
  handle text not null unique,
  display_name text not null,
  avatar_url text,
  bio text not null default '',
  role public.player_role not null default 'player',
  primary_game_id uuid references public.games(id) on delete set null,
  in_game_ids jsonb not null default '{}'::jsonb,
  is_minor boolean not null default false,
  guardian_consent boolean not null default false,
  guardian_name text,
  phone_private text,
  email_private text,
  is_sample boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_players_updated_at on public.players;
create trigger trg_players_updated_at before update on public.players
for each row execute function public.set_updated_at();

-- Public-safe player view (explicitly excludes PII)
create or replace view public.public_players as
select
  id,
  handle,
  display_name,
  avatar_url,
  bio,
  primary_game_id,
  is_sample,
  created_at
from public.players
where deleted_at is null;

-- ----------------------------------------------------------------------------
-- 3. Teams
-- ----------------------------------------------------------------------------
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  tag text not null,
  logo_url text,
  captain_player_id uuid references public.players(id) on delete set null,
  primary_game_id uuid references public.games(id) on delete set null,
  region text not null default 'Hyderabad',
  bio text not null default '',
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_teams_updated_at on public.teams;
create trigger trg_teams_updated_at before update on public.teams
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Team Members
-- ----------------------------------------------------------------------------
create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  in_game_name text not null,
  in_game_id text not null,
  role public.team_member_role not null default 'member',
  joined_at timestamptz not null default now(),
  unique (team_id, player_id)
);

-- ----------------------------------------------------------------------------
-- 5. Points Rules (customizable placement/kill points & tie-break order)
-- ----------------------------------------------------------------------------
create table if not exists public.points_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  game_id uuid references public.games(id) on delete set null,
  mode public.game_mode,
  placement_points jsonb not null default '{"1":10,"2":6,"3":5,"4":4,"5":3,"6":2,"7":1,"8":1}'::jsonb,
  kill_points numeric(8,2) not null default 1 check (kill_points >= 0),
  tie_break_order text[] not null default array['total_points','wins','placement_points','kills','best_placement'],
  is_default boolean not null default false,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_points_rules_updated_at on public.points_rules;
create trigger trg_points_rules_updated_at before update on public.points_rules
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. Tournaments (entry_fee kept for future use; free entry now, no payments)
-- ----------------------------------------------------------------------------
create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  game_id uuid not null references public.games(id) on delete restrict,
  mode public.game_mode not null default 'squad',
  status public.tournament_status not null default 'draft',
  format public.tournament_format not null default 'battle_royale',
  description text not null default '',
  rules_md text not null default '',
  eligibility_md text not null default '',
  prize_pool_text text not null default 'TBA',
  prize_breakdown jsonb not null default '[]'::jsonb,
  entry_fee numeric(10,2) not null default 0 check (entry_fee >= 0),
  venue_type public.venue_type not null default 'online',
  venue_area text not null default 'Hyderabad (Online)',
  banner_url text,
  max_slots int not null check (max_slots between 2 and 256),
  registration_opens_at timestamptz,
  registration_closes_at timestamptz,
  starts_at timestamptz not null,
  ends_at timestamptz,
  points_rule_id uuid references public.points_rules(id) on delete set null,
  custom_placement_points jsonb,
  custom_kill_points numeric(8,2) check (custom_kill_points is null or custom_kill_points >= 0),
  custom_tie_break_order text[],
  closed_reason text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_tournaments_updated_at on public.tournaments;
create trigger trg_tournaments_updated_at before update on public.tournaments
for each row execute function public.set_updated_at();

create index if not exists idx_tournaments_game_status on public.tournaments(game_id, status);
create index if not exists idx_tournaments_starts_at on public.tournaments(starts_at);

-- ----------------------------------------------------------------------------
-- 7. Registrations
-- ----------------------------------------------------------------------------
create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  team_id uuid references public.teams(id) on delete set null,
  team_name text not null,
  captain_player_id uuid not null references public.players(id) on delete restrict,
  captain_ign text not null,
  captain_in_game_id text not null,
  captain_phone_private text not null,
  status public.registration_status not null default 'pending',
  is_minor_declared boolean not null default false,
  guardian_consent boolean not null default false,
  guardian_name text,
  accepted_rules_at timestamptz not null,
  review_note text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_minor_guardian_consent check (not is_minor_declared or guardian_consent = true)
);

drop trigger if exists trg_registrations_updated_at on public.registrations;
create trigger trg_registrations_updated_at before update on public.registrations
for each row execute function public.set_updated_at();

create index if not exists idx_registrations_tournament_status on public.registrations(tournament_id, status);
create index if not exists idx_registrations_captain on public.registrations(captain_player_id);

-- ----------------------------------------------------------------------------
-- 8. Registration Players (enforces 1 player per tournament & unique IGN ID)
-- ----------------------------------------------------------------------------
create table if not exists public.registration_players (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references public.registrations(id) on delete cascade,
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  player_id uuid references public.players(id) on delete set null,
  in_game_name text not null,
  in_game_id text not null,
  in_game_id_normalized text generated always as (lower(btrim(in_game_id))) stored,
  is_captain boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists uq_reg_player_active_per_tournament
  on public.registration_players(tournament_id, player_id)
  where is_active = true and player_id is not null;

create unique index if not exists uq_reg_ign_active_per_tournament
  on public.registration_players(tournament_id, in_game_id_normalized)
  where is_active = true;

-- Sync active flag when registration status changes
create or replace function public.sync_registration_players_active()
returns trigger
language plpgsql
as $$
declare
  v_active boolean;
begin
  v_active := new.status in ('pending', 'approved', 'waitlisted');
  update public.registration_players
     set is_active = v_active
   where registration_id = new.id;
  return new;
end;
$$;

drop trigger if exists trg_sync_reg_players_active on public.registrations;
create trigger trg_sync_reg_players_active after update of status on public.registrations
for each row execute function public.sync_registration_players_active();

-- Enforce slot cap inside the database on insert or reactivation
create or replace function public.enforce_tournament_slot_limit()
returns trigger
language plpgsql
as $$
declare
  v_max_slots int;
  v_used_slots int;
begin
  if new.status in ('pending', 'approved') then
    if tg_op = 'UPDATE' and old.status in ('pending', 'approved') and old.tournament_id = new.tournament_id then
      return new;
    end if;

    select max_slots into v_max_slots
      from public.tournaments
     where id = new.tournament_id
     for update;

    if v_max_slots is null then
      raise exception 'TOURNAMENT_NOT_FOUND';
    end if;

    select count(*)::int into v_used_slots
      from public.registrations
     where tournament_id = new.tournament_id
       and status in ('pending', 'approved')
       and (tg_op = 'INSERT' or id <> new.id);

    if v_used_slots >= v_max_slots then
      raise exception 'SLOTS_FULL';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_slot_limit on public.registrations;
create trigger trg_enforce_slot_limit before insert or update of status, tournament_id on public.registrations
for each row execute function public.enforce_tournament_slot_limit();

-- ----------------------------------------------------------------------------
-- 9. Matches (room credentials stored separately in match_room_secrets)
-- ----------------------------------------------------------------------------
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  title text not null,
  stage text not null default 'Finals',
  round_number int not null default 1 check (round_number >= 1),
  match_number int not null default 1 check (match_number >= 1),
  map_name text,
  mode public.game_mode not null default 'squad',
  status public.match_status not null default 'scheduled',
  starts_at timestamptz not null,
  team_a_id uuid references public.teams(id) on delete set null,
  team_b_id uuid references public.teams(id) on delete set null,
  team_a_score numeric(10,2),
  team_b_score numeric(10,2),
  winner_team_id uuid references public.teams(id) on delete set null,
  next_match_id uuid references public.matches(id) on delete set null,
  next_match_slot text check (next_match_slot is null or next_match_slot in ('a', 'b')),
  room_released boolean not null default false,
  room_released_at timestamptz,
  stream_url text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_matches_updated_at on public.matches;
create trigger trg_matches_updated_at before update on public.matches
for each row execute function public.set_updated_at();

create index if not exists idx_matches_tournament on public.matches(tournament_id, round_number, match_number);
create index if not exists idx_matches_starts_at on public.matches(starts_at);

-- Separate table strictly for encrypted room ID & password (AES-256-GCM)
-- ZERO public/authenticated RLS policies. Service role only.
create table if not exists public.match_room_secrets (
  match_id uuid primary key references public.matches(id) on delete cascade,
  room_id_encrypted text not null,
  room_password_encrypted text not null,
  updated_by_player_id uuid references public.players(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 10. Scores (automatic points calculation trigger from tournament/rule)
-- ----------------------------------------------------------------------------
create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  registration_id uuid references public.registrations(id) on delete set null,
  placement int not null check (placement >= 1),
  kills int not null default 0 check (kills >= 0),
  bonus_points numeric(8,2) not null default 0,
  penalty_points numeric(8,2) not null default 0 check (penalty_points >= 0),
  placement_points numeric(8,2) not null default 0,
  kill_points numeric(8,2) not null default 0,
  total_points numeric(10,2) not null default 0,
  notes text,
  entered_by_player_id uuid references public.players(id) on delete set null,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (match_id, team_id)
);

create or replace function public.compute_score_totals()
returns trigger
language plpgsql
as $$
declare
  v_placement_map jsonb;
  v_kill_mult numeric(8,2);
  v_t_placement jsonb;
  v_t_kill numeric(8,2);
  v_r_placement jsonb;
  v_r_kill numeric(8,2);
begin
  select t.custom_placement_points, t.custom_kill_points, r.placement_points, r.kill_points
    into v_t_placement, v_t_kill, v_r_placement, v_r_kill
    from public.tournaments t
    left join public.points_rules r on r.id = t.points_rule_id
   where t.id = new.tournament_id;

  v_placement_map := coalesce(v_t_placement, v_r_placement, '{"1":10,"2":6,"3":5,"4":4,"5":3,"6":2,"7":1,"8":1}'::jsonb);
  v_kill_mult := coalesce(v_t_kill, v_r_kill, 1);

  new.placement_points := coalesce((v_placement_map ->> new.placement::text)::numeric, 0);
  new.kill_points := new.kills * v_kill_mult;
  new.total_points := new.placement_points + new.kill_points + new.bonus_points - new.penalty_points;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_scores_compute_totals on public.scores;
create trigger trg_scores_compute_totals before insert or update of placement, kills, bonus_points, penalty_points, tournament_id
on public.scores for each row execute function public.compute_score_totals();

create index if not exists idx_scores_tournament_team on public.scores(tournament_id, team_id);

-- ----------------------------------------------------------------------------
-- 11. News
-- ----------------------------------------------------------------------------
create table if not exists public.news (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  excerpt text not null default '',
  body_md text not null default '',
  cover_url text,
  category text not null default 'Announcement',
  published boolean not null default false,
  published_at timestamptz,
  author_name text not null default 'Charminar Arena Desk',
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_news_updated_at on public.news;
create trigger trg_news_updated_at before update on public.news
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 12. Gallery
-- ----------------------------------------------------------------------------
create table if not exists public.gallery (
  id uuid primary key default gen_random_uuid(),
  album_slug text not null,
  album_title text not null,
  tournament_id uuid references public.tournaments(id) on delete set null,
  title text not null,
  caption text not null default '',
  image_url text not null,
  thumb_url text,
  alt_text text not null,
  sort_order int not null default 0,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_gallery_updated_at on public.gallery;
create trigger trg_gallery_updated_at before update on public.gallery
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 13. Page Content (editable Home, Details default blocks, Contact details)
-- ----------------------------------------------------------------------------
create table if not exists public.page_content (
  id uuid primary key default gen_random_uuid(),
  page_key text not null unique,
  title text not null,
  subtitle text not null default '',
  body jsonb not null default '{}'::jsonb,
  updated_by_player_id uuid references public.players(id) on delete set null,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_page_content_updated_at on public.page_content;
create trigger trg_page_content_updated_at before update on public.page_content
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 14. Contact Messages (admin read-only)
-- ----------------------------------------------------------------------------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text,
  subject text not null,
  message text not null,
  status public.contact_status not null default 'new',
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 15. Audit Logs (admin actions, append-only)
-- ----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_clerk_id text not null,
  actor_player_id uuid references public.players(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 16. Account / Data Deletion Requests
-- ----------------------------------------------------------------------------
create table if not exists public.deletion_requests (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  clerk_user_id text not null,
  reason text not null default '',
  status public.deletion_status not null default 'pending',
  requested_at timestamptz not null default now(),
  processed_at timestamptz
);

-- ----------------------------------------------------------------------------
-- 17. Serverless Rate-Limit Buckets (service role only)
-- ----------------------------------------------------------------------------
create table if not exists public.rate_limit_buckets (
  key text primary key,
  count int not null,
  reset_at timestamptz not null
);

create or replace function public.consume_rate_limit(
  p_key text,
  p_limit int,
  p_window_seconds int
)
returns table(allowed boolean, remaining int, reset_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_reset timestamptz := v_now + make_interval(secs => p_window_seconds);
  v_count int;
  v_cur_reset timestamptz;
begin
  insert into public.rate_limit_buckets(key, count, reset_at)
  values (p_key, 1, v_reset)
  on conflict (key) do update
    set count = case
          when public.rate_limit_buckets.reset_at <= v_now then 1
          else public.rate_limit_buckets.count + 1
        end,
        reset_at = case
          when public.rate_limit_buckets.reset_at <= v_now then v_reset
          else public.rate_limit_buckets.reset_at
        end
  returning public.rate_limit_buckets.count, public.rate_limit_buckets.reset_at
  into v_count, v_cur_reset;

  return query select (v_count <= p_limit), greatest(0, p_limit - v_count), v_cur_reset;
end;
$$;

revoke all on function public.consume_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, int, int) to service_role;

-- ----------------------------------------------------------------------------
-- Atomic Registration RPC (serialized locking + duplicate & slot checks)
-- ----------------------------------------------------------------------------
create or replace function public.register_team_atomic(
  p_tournament_id uuid,
  p_team_name text,
  p_captain_player_id uuid,
  p_captain_ign text,
  p_captain_in_game_id text,
  p_captain_phone text,
  p_is_minor boolean,
  p_guardian_consent boolean,
  p_guardian_name text,
  p_members jsonb,
  p_team_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_t public.tournaments%rowtype;
  v_used int;
  v_reg_id uuid;
  v_team_id uuid := p_team_id;
  v_team_slug text;
  v_member jsonb;
  v_required_members int;
  v_member_count int;
  v_member_player_id uuid;
  v_member_ign text;
  v_member_igid text;
begin
  select * into v_t
    from public.tournaments
   where id = p_tournament_id
   for update;

  if v_t.id is null then
    raise exception 'TOURNAMENT_NOT_FOUND';
  end if;

  if v_t.status <> 'registration_open' then
    raise exception 'REGISTRATION_CLOSED';
  end if;

  if v_t.registration_opens_at is not null and now() < v_t.registration_opens_at then
    raise exception 'REGISTRATION_NOT_OPEN_YET';
  end if;

  if v_t.registration_closes_at is not null and now() > v_t.registration_closes_at then
    raise exception 'REGISTRATION_DEADLINE_PASSED';
  end if;

  if p_is_minor and not p_guardian_consent then
    raise exception 'GUARDIAN_CONSENT_REQUIRED';
  end if;

  v_required_members := case v_t.mode
    when 'solo' then 1
    when 'duo' then 2
    when 'squad' then 4
  end;

  v_member_count := 1 + coalesce(jsonb_array_length(p_members), 0);
  if v_member_count > v_required_members then
    raise exception 'TOO_MANY_MEMBERS';
  end if;
  if v_t.mode = 'duo' and v_member_count < 2 then
    raise exception 'MEMBER_COUNT_MISMATCH';
  end if;
  if v_t.mode = 'squad' and v_member_count < 4 then
    raise exception 'MEMBER_COUNT_MISMATCH';
  end if;

  select count(*)::int into v_used
    from public.registrations
   where tournament_id = p_tournament_id
     and status in ('pending', 'approved');

  if v_used >= v_t.max_slots then
    raise exception 'SLOTS_FULL';
  end if;

  -- Create a team record if one wasn't supplied
  if v_team_id is null then
    v_team_slug := lower(regexp_replace(p_team_name, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 6);
    insert into public.teams (slug, name, tag, captain_player_id, primary_game_id, region)
    values (
      trim(both '-' from v_team_slug),
      btrim(p_team_name),
      upper(substr(regexp_replace(p_team_name, '[^a-zA-Z0-9]', '', 'g'), 1, 4)),
      p_captain_player_id,
      v_t.game_id,
      'Hyderabad'
    )
    returning id into v_team_id;
  end if;

  insert into public.registrations (
    tournament_id,
    team_id,
    team_name,
    captain_player_id,
    captain_ign,
    captain_in_game_id,
    captain_phone_private,
    status,
    is_minor_declared,
    guardian_consent,
    guardian_name,
    accepted_rules_at
  ) values (
    p_tournament_id,
    v_team_id,
    btrim(p_team_name),
    p_captain_player_id,
    btrim(p_captain_ign),
    btrim(p_captain_in_game_id),
    btrim(p_captain_phone),
    'pending',
    p_is_minor,
    p_guardian_consent,
    nullif(btrim(coalesce(p_guardian_name, '')), ''),
    now()
  )
  returning id into v_reg_id;

  -- Insert captain into registration_players (unique constraints block duplicates)
  insert into public.registration_players (
    registration_id, tournament_id, player_id, in_game_name, in_game_id, is_captain, is_active
  ) values (
    v_reg_id, p_tournament_id, p_captain_player_id, btrim(p_captain_ign), btrim(p_captain_in_game_id), true, true
  );

  -- Insert members into registration_players
  for v_member in select * from jsonb_array_elements(coalesce(p_members, '[]'::jsonb))
  loop
    v_member_player_id := nullif(v_member ->> 'player_id', '')::uuid;
    v_member_ign := btrim(coalesce(v_member ->> 'in_game_name', ''));
    v_member_igid := btrim(coalesce(v_member ->> 'in_game_id', ''));

    if v_member_ign = '' or v_member_igid = '' then
      raise exception 'INVALID_MEMBER';
    end if;

    insert into public.registration_players (
      registration_id, tournament_id, player_id, in_game_name, in_game_id, is_captain, is_active
    ) values (
      v_reg_id, p_tournament_id, v_member_player_id, v_member_ign, v_member_igid, false, true
    );
  end loop;

  return jsonb_build_object(
    'registration_id', v_reg_id,
    'team_id', v_team_id,
    'status', 'pending'
  );
end;
$$;

revoke all on function public.register_team_atomic(uuid, text, uuid, text, text, text, boolean, boolean, text, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.register_team_atomic(uuid, text, uuid, text, text, text, boolean, boolean, text, jsonb, uuid) to service_role;

-- ----------------------------------------------------------------------------
-- Slot Count Helper View (safe public aggregate, no PII)
-- ----------------------------------------------------------------------------
create or replace view public.tournament_slot_counts as
select
  t.id as tournament_id,
  t.max_slots,
  count(r.id) filter (where r.status in ('pending', 'approved'))::int as used_slots,
  greatest(0, t.max_slots - count(r.id) filter (where r.status in ('pending', 'approved'))::int) as slots_left
from public.tournaments t
left join public.registrations r on r.tournament_id = t.id
where t.status <> 'draft'
group by t.id, t.max_slots;

-- ----------------------------------------------------------------------------
-- Row Level Security: ENABLE & FORCE on EVERY table (deny by default)
-- ----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'games',
    'players',
    'teams',
    'team_members',
    'points_rules',
    'tournaments',
    'registrations',
    'registration_players',
    'matches',
    'match_room_secrets',
    'scores',
    'news',
    'gallery',
    'page_content',
    'contact_messages',
    'audit_logs',
    'deletion_requests',
    'rate_limit_buckets'
  ]
  loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('alter table public.%I force row level security;', t);
  end loop;
end $$;

-- Public read-only catalog policies (explicitly exclude drafts, PII, secrets)
drop policy if exists games_public_read on public.games;
create policy games_public_read on public.games for select to anon, authenticated using (active = true);

drop policy if exists teams_public_read on public.teams;
create policy teams_public_read on public.teams for select to anon, authenticated using (true);

drop policy if exists team_members_public_read on public.team_members;
create policy team_members_public_read on public.team_members for select to anon, authenticated using (true);

drop policy if exists points_rules_public_read on public.points_rules;
create policy points_rules_public_read on public.points_rules for select to anon, authenticated using (true);

drop policy if exists tournaments_public_read on public.tournaments;
create policy tournaments_public_read on public.tournaments for select to anon, authenticated using (status <> 'draft');

drop policy if exists matches_public_read on public.matches;
create policy matches_public_read on public.matches for select to anon, authenticated using (
  exists (
    select 1 from public.tournaments t
    where t.id = matches.tournament_id and t.status <> 'draft'
  )
);

drop policy if exists scores_public_read on public.scores;
create policy scores_public_read on public.scores for select to anon, authenticated using (
  exists (
    select 1 from public.tournaments t
    where t.id = scores.tournament_id and t.status <> 'draft'
  )
);

drop policy if exists news_public_read on public.news;
create policy news_public_read on public.news for select to anon, authenticated using (published = true);

drop policy if exists gallery_public_read on public.gallery;
create policy gallery_public_read on public.gallery for select to anon, authenticated using (true);

drop policy if exists page_content_public_read on public.page_content;
create policy page_content_public_read on public.page_content for select to anon, authenticated using (true);

-- Explicitly NO public/authenticated policies on:
--   players (contains phone_private, email_private, guardian_name)
--   registrations (contains captain_phone_private, guardian_name)
--   registration_players
--   match_room_secrets (encrypted room IDs and passwords)
--   contact_messages
--   audit_logs
--   deletion_requests
--   rate_limit_buckets
-- All writes across ALL tables require service_role via Next.js server routes/actions.

-- Views should respect invoker privileges so anon cannot bypass RLS unintentionally.
-- Expose public_players & tournament_slot_counts via security_definer functions or server queries only.
revoke all on public.public_players from public, anon, authenticated;
grant select on public.public_players to service_role;

revoke all on public.tournament_slot_counts from public, anon, authenticated;
grant select on public.tournament_slot_counts to service_role;


-- ============================================================================
-- SOURCE: 0002_seed_sample.sql
-- ============================================================================

-- ============================================================================
-- CHARMINAR ARENA — Sample Seed Data (ALL rows explicitly flagged is_sample=true)
-- ============================================================================
-- IMPORTANT: Run ONLY on development/staging databases, or clean sample rows
-- with: DELETE FROM <table> WHERE is_sample = true; before going live.
-- Never seed real phone numbers, emails, or plaintext room passwords.

-- Fixed UUIDs for idempotent re-seeding
-- Games (4 minarets of the Charminar)
insert into public.games (id, slug, name, short_name, description, minaret_index, accent_color, modes, sort_order, is_sample)
values
  ('10000000-0000-4000-8000-000000000001', 'bgmi', 'Battlegrounds Mobile India', 'BGMI', 'Four-squad tactical survival across Erangel, Miramar, and Sanhok lobbies tuned for Hyderabad contenders.', 0, '#C59B45', array['solo','duo','squad']::public.game_mode[], 1, true),
  ('10000000-0000-4000-8000-000000000002', 'cod-mobile', 'Call of Duty: Mobile', 'COD:M', 'High-tempo Search & Destroy brackets and tight Hardpoint eliminations under neon floodlights.', 1, '#D7263D', array['solo','duo','squad']::public.game_mode[], 2, true),
  ('10000000-0000-4000-8000-000000000003', 'free-fire-max', 'Free Fire MAX', 'FF MAX', 'Fast-drop Bermuda and Purgatory skirmishes rewarding aggressive early rotations and crisp finishes.', 2, '#12A594', array['solo','duo','squad']::public.game_mode[], 3, true),
  ('10000000-0000-4000-8000-000000000004', 'farlight-84', 'Farlight 84', 'FL84', 'Vertical jetpack battles and high-velocity hero-shooter duels built for modern mobile rosters.', 3, '#E9DFC8', array['solo','duo','squad']::public.game_mode[], 4, true)
on conflict (slug) do nothing;

-- Points Rules
insert into public.points_rules (id, name, game_id, mode, placement_points, kill_points, tie_break_order, is_default, is_sample)
values
  ('20000000-0000-4000-8000-000000000001', 'Standard BGMI Squad (10-pt WWCD)', '10000000-0000-4000-8000-000000000001', 'squad', '{"1":10,"2":6,"3":5,"4":4,"5":3,"6":2,"7":1,"8":1}'::jsonb, 1, array['total_points','wins','placement_points','kills','best_placement'], true, true),
  ('20000000-0000-4000-8000-000000000002', 'Free Fire MAX Turbo (12-pt Booyah)', '10000000-0000-4000-8000-000000000003', 'squad', '{"1":12,"2":9,"3":8,"4":7,"5":6,"6":4,"7":2,"8":1}'::jsonb, 1, array['total_points','wins','kills','placement_points','best_placement'], false, true),
  ('20000000-0000-4000-8000-000000000003', 'Farlight 84 Skyfall (15-pt Apex)', '10000000-0000-4000-8000-000000000004', 'squad', '{"1":15,"2":12,"3":9,"4":6,"5":4,"6":2,"7":1,"8":1}'::jsonb, 1.5, array['total_points','wins','kills','placement_points','best_placement'], false, true),
  ('20000000-0000-4000-8000-000000000004', 'COD:M Elimination (Win Bonus)', '10000000-0000-4000-8000-000000000002', 'squad', '{"1":3,"2":0}'::jsonb, 0.25, array['total_points','wins','kills','best_placement'], false, true)
on conflict (id) do nothing;

-- Sample Players (no PII populated)
insert into public.players (id, clerk_user_id, handle, display_name, bio, role, primary_game_id, in_game_ids, is_sample)
values
  ('30000000-0000-4000-8000-000000000001', null, 'nizam-blade', 'Aarav Rao', 'IGL and anchor based in Banjara Hills. [Sample Profile]', 'player', '10000000-0000-4000-8000-000000000001', '{"bgmi":"5501122334"}'::jsonb, true),
  ('30000000-0000-4000-8000-000000000002', null, 'deccan-kestrel', 'Zoya Mirza', 'Entry fragger focusing on tight CQC holds. [Sample Profile]', 'player', '10000000-0000-4000-8000-000000000002', '{"cod-mobile":"CODM-88210"}'::jsonb, true),
  ('30000000-0000-4000-8000-000000000003', null, 'golconda-vex', 'Karthik Reddy', 'Fast-rotate rusher for Bermuda customs. [Sample Profile]', 'player', '10000000-0000-4000-8000-000000000003', '{"free-fire-max":"FFM-441098"}'::jsonb, true),
  ('30000000-0000-4000-8000-000000000004', null, 'hussain-zero', 'Rohan Kulkarni', 'Jetpack flanker and sniper flex. [Sample Profile]', 'player', '10000000-0000-4000-8000-000000000004', '{"farlight-84":"FL84-77204"}'::jsonb, true),
  ('30000000-0000-4000-8000-000000000005', null, 'jubilee-arc', 'Meera Nair', 'Support grenade specialist and scout. [Sample Profile]', 'player', '10000000-0000-4000-8000-000000000001', '{"bgmi":"5509988776"}'::jsonb, true),
  ('30000000-0000-4000-8000-000000000006', null, 'secbad-fang', 'Farhan Ali', 'S&D clutch caller and SMG main. [Sample Profile]', 'player', '10000000-0000-4000-8000-000000000002', '{"cod-mobile":"CODM-71029"}'::jsonb, true)
on conflict (id) do nothing;

-- Sample Teams
insert into public.teams (id, slug, name, tag, captain_player_id, primary_game_id, region, bio, is_sample)
values
  ('40000000-0000-4000-8000-000000000001', 'deccan-ronin', 'Deccan Ronin', 'DRN', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Hyderabad', 'Sample squad forged in Old City late-night scrims.', true),
  ('40000000-0000-4000-8000-000000000002', 'charminar-vanguard', 'Charminar Vanguard', 'CMV', '30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'Hyderabad', 'Sample tactical roster specializing in Search & Destroy.', true),
  ('40000000-0000-4000-8000-000000000003', 'golconda-crimson', 'Golconda Crimson', 'GLC', '30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', 'Secunderabad', 'Sample high-aggression Free Fire MAX unit.', true),
  ('40000000-0000-4000-8000-000000000004', 'pearl-city-pulse', 'Pearl City Pulse', 'PCP', '30000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000004', 'HITEC City', 'Sample aerial dive squad competing in Farlight 84.', true)
on conflict (slug) do nothing;

insert into public.team_members (team_id, player_id, in_game_name, in_game_id, role)
values
  ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'NizamBlade', '5501122334', 'captain'),
  ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000005', 'JubileeArc', '5509988776', 'member'),
  ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 'DeccanKestrel', 'CODM-88210', 'captain'),
  ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000006', 'SecbadFang', 'CODM-71029', 'member'),
  ('40000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000003', 'GolcondaVex', 'FFM-441098', 'captain'),
  ('40000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000004', 'HussainZero', 'FL84-77204', 'captain')
on conflict (team_id, player_id) do nothing;

-- Sample Tournaments (entry_fee = 0; free entry now)
insert into public.tournaments (
  id, slug, title, game_id, mode, status, format, description, rules_md, eligibility_md,
  prize_pool_text, prize_breakdown, entry_fee, venue_type, venue_area, max_slots,
  registration_opens_at, registration_closes_at, starts_at, ends_at, points_rule_id, is_sample
)
values
  (
    '50000000-0000-4000-8000-000000000001',
    'hyderabad-night-crown-bgmi-s1',
    'Hyderabad Night Crown — BGMI S1',
    '10000000-0000-4000-8000-000000000001',
    'squad',
    'registration_open',
    'battle_royale',
    'Signature 4-map Erangel/Miramar/Sanhok showcase for Hyderabad squads. Sample tournament data.',
    E'- Emulators, tablets outside allowed tier, and third-party scripts are strictly banned.\n- Check-in opens 30 minutes prior to first drop (IST).\n- Captains must keep their approved lineup active throughout the lobby.\n- Room ID & Password release only inside My Matches after approval.',
    E'- Open to players in and near Hyderabad.\n- Free entry (₹0). No payment required.\n- Players under 18 must submit parent or guardian consent.',
    '₹50,000 (Sample)',
    '[{"place":"1st","reward":"₹25,000 + Trophy"},{"place":"2nd","reward":"₹15,000"},{"place":"3rd","reward":"₹7,000"},{"place":"MVP","reward":"₹3,000"}]'::jsonb,
    0,
    'hybrid',
    'Banjara Hills LAN Finals / Online Qualifiers',
    16,
    now() - interval '3 days',
    now() + interval '10 days',
    now() + interval '12 days',
    now() + interval '14 days',
    '20000000-0000-4000-8000-000000000001',
    true
  ),
  (
    '50000000-0000-4000-8000-000000000002',
    'crimson-arch-codm-bracket',
    'Crimson Arch Invitational — COD:M',
    '10000000-0000-4000-8000-000000000002',
    'squad',
    'live',
    'single_elimination',
    'Single-elimination Search & Destroy bracket featuring four seed squads. Sample tournament data.',
    E'- Best-of-3 Search & Destroy.\n- Map picks alternate with lower seed banning first.\n- Disconnections are allowed one 3-minute tactical pause per map.',
    E'- Approved roster only.\n- Players under 18 require guardian consent.',
    '₹30,000 (Sample)',
    '[{"place":"1st","reward":"₹18,000"},{"place":"2nd","reward":"₹8,000"},{"place":"3rd-4th","reward":"₹2,000 each"}]'::jsonb,
    0,
    'online',
    'Hyderabad (Online)',
    8,
    now() - interval '15 days',
    now() - interval '2 days',
    now() - interval '1 hour',
    now() + interval '2 days',
    '20000000-0000-4000-8000-000000000004',
    true
  ),
  (
    '50000000-0000-4000-8000-000000000003',
    'emerald-drop-ffmax-duo',
    'Emerald Drop — Free Fire MAX Duo',
    '10000000-0000-4000-8000-000000000003',
    'duo',
    'registration_open',
    'battle_royale',
    'Fast-paced Bermuda and Purgatory duo circuit. Sample tournament data.',
    E'- No character skill exploits or stream sniping.\n- Tie-breakers follow total points, Booyahs, kills, placement points.',
    E'- Duos of 2 verified players.\n- Free entry (₹0).',
    '₹20,000 (Sample)',
    '[{"place":"1st","reward":"₹12,000"},{"place":"2nd","reward":"₹5,000"},{"place":"3rd","reward":"₹3,000"}]'::jsonb,
    0,
    'online',
    'Hyderabad (Online)',
    24,
    now() - interval '1 day',
    now() + interval '18 days',
    now() + interval '20 days',
    now() + interval '20 days' + interval '5 hours',
    '20000000-0000-4000-8000-000000000002',
    true
  ),
  (
    '50000000-0000-4000-8000-000000000004',
    'skyfall-solo-farlight-84',
    'Skyfall Solo Blitz — Farlight 84',
    '10000000-0000-4000-8000-000000000004',
    'solo',
    'registration_open',
    'battle_royale',
    'Solo jetpack skirmish for Hyderabad aerial duelists. Sample tournament data.',
    E'- Standard solo ruleset across 3 consecutive lobbies.\n- Zero teaming tolerated.',
    E'- Individual entry, free of charge.\n- Guardian consent needed if under 18.',
    '₹15,000 (Sample)',
    '[{"place":"1st","reward":"₹9,000"},{"place":"2nd","reward":"₹4,000"},{"place":"3rd","reward":"₹2,000"}]'::jsonb,
    0,
    'lan',
    'HITEC City Community Arena, Hyderabad',
    32,
    now() - interval '2 days',
    now() + interval '25 days',
    now() + interval '27 days',
    now() + interval '27 days' + interval '6 hours',
    '20000000-0000-4000-8000-000000000003',
    true
  )
on conflict (slug) do nothing;

-- Sample Matches (Bracket + BR) — NO room passwords seeded in SQL
insert into public.matches (
  id, tournament_id, title, stage, round_number, match_number, map_name, mode, status,
  starts_at, team_a_id, team_b_id, team_a_score, team_b_score, winner_team_id, room_released, is_sample
)
values
  ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', 'Lobby Alpha — Match 1', 'Qualifiers', 1, 1, 'Erangel', 'squad', 'completed', now() - interval '2 days', null, null, null, null, null, false, true),
  ('60000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001', 'Lobby Alpha — Match 2', 'Grand Finals', 2, 1, 'Miramar', 'squad', 'scheduled', now() + interval '12 days', null, null, null, null, null, false, true),
  ('60000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000002', 'Semifinal A', 'Semifinals', 1, 1, 'Standoff', 'squad', 'completed', now() - interval '3 hours', '40000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', 2, 1, '40000000-0000-4000-8000-000000000002', false, true),
  ('60000000-0000-4000-8000-000000000004', '50000000-0000-4000-8000-000000000002', 'Semifinal B', 'Semifinals', 1, 2, 'Firing Range', 'squad', 'completed', now() - interval '2 hours', '40000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000004', 2, 0, '40000000-0000-4000-8000-000000000003', false, true),
  ('60000000-0000-4000-8000-000000000005', '50000000-0000-4000-8000-000000000002', 'Grand Final', 'Finals', 2, 1, 'Raid', 'squad', 'live', now() + interval '1 hour', '40000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000003', null, null, null, false, true)
on conflict (id) do nothing;

-- Sample Scores (auto-computed via compute_score_totals trigger)
insert into public.scores (tournament_id, match_id, team_id, placement, kills, notes, is_sample)
values
  ('50000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 1, 11, 'Sample match score', true),
  ('50000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000003', 2, 8, 'Sample match score', true),
  ('50000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', 3, 6, 'Sample match score', true),
  ('50000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000004', 4, 5, 'Sample match score', true)
on conflict (match_id, team_id) do nothing;

-- Sample News
insert into public.news (slug, title, excerpt, body_md, category, published, published_at, is_sample)
values
  ('season-1-hyderabad-circuit-announced', 'Season 1 Hyderabad Circuit Announced [Sample]', 'Four minarets, four titles, zero entry fee. Registration opens for Hyderabad squads this week.', E'Charminar Arena opens its inaugural community season across BGMI, Call of Duty: Mobile, Free Fire MAX, and Farlight 84.\n\nAll tournaments are free to enter during Season 1. Approved captains will receive private room IDs and passwords strictly inside the My Matches portal.', 'Announcement', true, now() - interval '2 days', true),
  ('guardian-consent-and-fair-play-policy', 'Fair Play & Under-18 Guardian Consent [Sample]', 'How we verify players, keep phone numbers private, and protect competitive integrity.', E'Every lobby enforces strict unique-player and unique-in-game-ID constraints at the database layer. Phone numbers and emails are never displayed publicly.\n\nPlayers under 18 must check the parent or guardian consent declaration before registering.', 'Rules', true, now() - interval '5 days', true),
  ('lite-mode-low-end-android-update', 'Smooth 60fps Lite Mode for Phones [Sample]', 'Toggle off the 3D arena anytime while keeping live scores, brackets, and room IDs instant.', E'Charminar Arena detects device GPU capability automatically and lets players switch into Lite mode with one click from the header.', 'Platform', true, now() - interval '8 days', true)
on conflict (slug) do nothing;

-- Sample Gallery (procedural SVG posters inside /public/gallery)
insert into public.gallery (album_slug, album_title, tournament_id, title, caption, image_url, thumb_url, alt_text, sort_order, is_sample)
values
  ('season-1-launch', 'Season 1 Launch [Sample]', '50000000-0000-4000-8000-000000000001', 'Night Crown Stage Concept', 'Stylised Charminar arena arch lighting study [Sample].', '/gallery/arch-night.svg', '/gallery/arch-night.svg', 'Stylised Charminar arch in night violet with brass lines and lac red glow', 1, true),
  ('season-1-launch', 'Season 1 Launch [Sample]', '50000000-0000-4000-8000-000000000002', 'Crimson Minaret Beacon', 'COD:M elimination stage banner [Sample].', '/gallery/crimson-beacon.svg', '/gallery/crimson-beacon.svg', 'Geometric crimson minaret emblem over dark grid backdrop', 2, true),
  ('season-1-launch', 'Season 1 Launch [Sample]', '50000000-0000-4000-8000-000000000003', 'Teal Drop Zone Poster', 'Free Fire MAX duo lobby key visual [Sample].', '/gallery/teal-drop.svg', '/gallery/teal-drop.svg', 'Teal diagonal arch motif representing Free Fire MAX circuit', 3, true),
  ('season-1-launch', 'Season 1 Launch [Sample]', '50000000-0000-4000-8000-000000000004', 'Skyfall Vector Emblem', 'Farlight 84 solo blitz graphic [Sample].', '/gallery/skyfall-vector.svg', '/gallery/skyfall-vector.svg', 'Ivory and brass geometric horizon card for Farlight 84', 4, true)
on conflict do nothing;

-- Editable Page Content
insert into public.page_content (page_key, title, subtitle, body)
values
  ('home', 'CHARMINAR ARENA', 'HYDERABAD''S NIGHT CIRCUIT', '{"tagline":"Four minarets. Four titles. Zero entry fee.","cta_primary":"Register Squad","cta_secondary":"Explore Arena","how_to_join":["Create your verified account and set your in-game ID.","Pick an open BGMI, COD:M, Free Fire MAX, or Farlight 84 bracket.","Submit solo, duo, or squad details with rule acceptance.","Track approval and unlock encrypted room credentials inside My Matches."]}'::jsonb),
  ('contact', 'Contact the Desk', 'Questions about scrims, rules, LAN venues, or partnerships.', '{"venue_area":"Old City & Banjara Hills, Hyderabad, Telangana","email":"hello@charminararena.example","discord":"https://discord.com","instagram":"https://instagram.com","youtube":"https://youtube.com","hours":"10:00 AM – 10:00 PM IST"}'::jsonb)
on conflict (page_key) do nothing;


-- ============================================================================
-- SOURCE: 0003_esports_portal.sql
-- ============================================================================

-- ============================================================================
-- CHARMINAR ARENA — Esports Portal Upgrade Migration (0003)
-- ============================================================================
-- Adds CMS-editable portal tables with strict draft/published workflow,
-- visibility toggles, sort ordering, YouTube-only video validation, seasons,
-- banners, home sections, partners/sponsors, season standings, social feeds,
-- navigation menus, and legal pages. All tables enforce FORCE RLS.

do $$ begin
  create type public.publish_status as enum ('draft', 'published');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.partner_kind as enum ('partner_team', 'sponsor');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.nav_location as enum ('header', 'footer_arena', 'footer_legal', 'header_cta');
exception when duplicate_object then null; end $$;

-- 1. Seasons & Series grouping
create table if not exists public.seasons (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  start_date timestamptz,
  end_date timestamptz,
  is_active boolean not null default false,
  sort_order int not null default 0,
  is_visible boolean not null default true,
  publish_status public.publish_status not null default 'published',
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_seasons_updated_at on public.seasons;
create trigger trg_seasons_updated_at before update on public.seasons
for each row execute function public.set_updated_at();

-- Enhance tournaments with season/series/stage metadata
alter table public.tournaments add column if not exists season_id uuid references public.seasons(id) on delete set null;
alter table public.tournaments add column if not exists series_name text not null default '';
alter table public.tournaments add column if not exists stage_label text not null default 'Grand Finals';
alter table public.tournaments add column if not exists is_featured boolean not null default false;
alter table public.tournaments add column if not exists sort_order int not null default 0;

-- Enhance news with featured flag, tags, visibility, ordering, draft/publish
alter table public.news add column if not exists is_featured boolean not null default false;
alter table public.news add column if not exists is_visible boolean not null default true;
alter table public.news add column if not exists sort_order int not null default 0;
alter table public.news add column if not exists publish_status public.publish_status not null default 'published';
alter table public.news add column if not exists related_tags text[] not null default array[]::text[];

-- 2. Announcement Hero Banners (slider)
create table if not exists public.home_banners (
  id uuid primary key default gen_random_uuid(),
  eyebrow text not null default '',
  headline text not null,
  subheadline text not null default '',
  image_url text not null,
  link_url text,
  cta_label text not null default 'Register now',
  cta_url text not null default '/tournaments',
  secondary_cta_label text,
  secondary_cta_url text,
  sort_order int not null default 0,
  is_visible boolean not null default true,
  publish_status public.publish_status not null default 'published',
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_home_banners_updated_at on public.home_banners;
create trigger trg_home_banners_updated_at before update on public.home_banners
for each row execute function public.set_updated_at();

-- 3. Home Section Registry (show/hide, reorder, edit headings & buttons)
create table if not exists public.home_sections (
  id uuid primary key default gen_random_uuid(),
  section_key text not null unique,
  eyebrow text not null default '',
  title text not null,
  subtitle text not null default '',
  cta_label text,
  cta_href text,
  sort_order int not null default 0,
  is_visible boolean not null default true,
  publish_status public.publish_status not null default 'published',
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_home_sections_updated_at on public.home_sections;
create trigger trg_home_sections_updated_at before update on public.home_sections
for each row execute function public.set_updated_at();

-- 4. Partner Teams & Sponsors
create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind public.partner_kind not null default 'partner_team',
  logo_url text,
  badge_text text not null default '',
  link_url text,
  team_id uuid references public.teams(id) on delete set null,
  sort_order int not null default 0,
  is_visible boolean not null default true,
  publish_status public.publish_status not null default 'published',
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_partners_updated_at on public.partners;
create trigger trg_partners_updated_at before update on public.partners
for each row execute function public.set_updated_at();

-- 5. Season / Series Points Standings
create table if not exists public.season_standings (
  id uuid primary key default gen_random_uuid(),
  season_id uuid references public.seasons(id) on delete set null,
  game_id uuid references public.games(id) on delete set null,
  series_name text not null default 'Season Circuit',
  team_id uuid references public.teams(id) on delete set null,
  team_name text not null,
  team_tag text not null default '',
  season_points numeric(10,2) not null default 0,
  matches_played int not null default 0 check (matches_played >= 0),
  wins int not null default 0 check (wins >= 0),
  kills int not null default 0 check (kills >= 0),
  sort_order int not null default 0,
  is_visible boolean not null default true,
  publish_status public.publish_status not null default 'published',
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_season_standings_updated_at on public.season_standings;
create trigger trg_season_standings_updated_at before update on public.season_standings
for each row execute function public.set_updated_at();

-- 6. Media Videos (STRICT YouTube-only embeds enforced in DB & server)
create table if not exists public.media_videos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  youtube_url text not null,
  youtube_video_id text not null check (youtube_video_id ~ '^[A-Za-z0-9_-]{11}$'),
  game_id uuid references public.games(id) on delete set null,
  tournament_id uuid references public.tournaments(id) on delete set null,
  category text not null default 'Highlights',
  published_at timestamptz not null default now(),
  sort_order int not null default 0,
  is_visible boolean not null default true,
  publish_status public.publish_status not null default 'published',
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_media_videos_updated_at on public.media_videos;
create trigger trg_media_videos_updated_at before update on public.media_videos
for each row execute function public.set_updated_at();

-- 7. Social Links
create table if not exists public.social_links (
  id uuid primary key default gen_random_uuid(),
  platform text not null,
  label text not null,
  handle text not null default '',
  url text not null,
  sort_order int not null default 0,
  is_visible boolean not null default true,
  publish_status public.publish_status not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_social_links_updated_at on public.social_links;
create trigger trg_social_links_updated_at before update on public.social_links
for each row execute function public.set_updated_at();

-- 8. Featured Social Posts
create table if not exists public.social_posts (
  id uuid primary key default gen_random_uuid(),
  platform text not null,
  author_handle text not null,
  caption text not null,
  image_url text,
  post_url text not null,
  posted_at timestamptz not null default now(),
  sort_order int not null default 0,
  is_visible boolean not null default true,
  publish_status public.publish_status not null default 'published',
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_social_posts_updated_at on public.social_posts;
create trigger trg_social_posts_updated_at before update on public.social_posts
for each row execute function public.set_updated_at();

-- 9. CMS Navigation Menu Links & Footer Links
create table if not exists public.site_navigation (
  id uuid primary key default gen_random_uuid(),
  location public.nav_location not null default 'header',
  label text not null,
  href text not null,
  sort_order int not null default 0,
  is_visible boolean not null default true,
  publish_status public.publish_status not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_site_navigation_updated_at on public.site_navigation;
create trigger trg_site_navigation_updated_at before update on public.site_navigation
for each row execute function public.set_updated_at();

-- 10. CMS Legal Pages (Privacy, Terms, Cookies, Rules of Conduct)
create table if not exists public.legal_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  subtitle text not null default '',
  body_md text not null default '',
  effective_date text not null default '2026-12-01',
  sort_order int not null default 0,
  is_visible boolean not null default true,
  publish_status public.publish_status not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_legal_pages_updated_at on public.legal_pages;
create trigger trg_legal_pages_updated_at before update on public.legal_pages
for each row execute function public.set_updated_at();

-- Enable & FORCE RLS on ALL new tables (public reads published & visible ONLY)
do $$
declare
  t text;
begin
  foreach t in array array[
    'seasons',
    'home_banners',
    'home_sections',
    'partners',
    'season_standings',
    'media_videos',
    'social_links',
    'social_posts',
    'site_navigation',
    'legal_pages'
  ]
  loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('alter table public.%I force row level security;', t);
    execute format('drop policy if exists %I on public.%I;', t || '_public_read', t);
    execute format(
      'create policy %I on public.%I for select to anon, authenticated using (publish_status = ''published'' and is_visible = true);',
      t || '_public_read',
      t
    );
  end loop;
end $$;


-- ============================================================================
-- SOURCE: 0005_admin_rbac_rooms_email_audit.sql
-- ============================================================================

-- ============================================================================
-- CHARMINAR ARENA — Admin RBAC, Soft Deletes, Suspensions, Rooms, Email Queue
--                   & Immutable Audit Log Migration (0005)
-- ============================================================================
-- Additive and fully idempotent. NEVER drops tables or deletes existing data.
-- Run AFTER 0001_init.sql and 0003_esports_portal.sql in Supabase SQL Editor.

-- ----------------------------------------------------------------------------
-- 1. Enum extensions (safe idempotent additions)
-- ----------------------------------------------------------------------------
do $$ begin
  alter type public.registration_status add value if not exists 'disqualified';
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.email_job_status as enum (
    'queued', 'sending', 'sent', 'failed', 'bounced', 'cancelled'
  );
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- 2. Soft-delete columns (deleted_at, deleted_by) across editable tables
--    (No data is ever hard-deleted from the Admin Panel.)
-- ----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'games',
    'tournaments',
    'matches',
    'scores',
    'points_rules',
    'teams',
    'players',
    'registrations',
    'news',
    'gallery',
    'contact_messages',
    'seasons',
    'home_banners',
    'home_sections',
    'partners',
    'season_standings',
    'media_videos',
    'social_links',
    'social_posts',
    'site_navigation',
    'legal_pages'
  ]
  loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I add column if not exists deleted_at timestamptz;', t);
      execute format('alter table public.%I add column if not exists deleted_by text;', t);
    end if;
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- 3. Player suspensions & bans
-- ----------------------------------------------------------------------------
alter table public.players add column if not exists is_suspended boolean not null default false;
alter table public.players add column if not exists is_permanent_ban boolean not null default false;
alter table public.players add column if not exists suspended_until timestamptz;
alter table public.players add column if not exists suspension_reason text;
alter table public.players add column if not exists suspended_by text;
alter table public.players add column if not exists suspended_at timestamptz;

create table if not exists public.player_suspensions (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  reason text not null,
  is_permanent boolean not null default false,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  lifted_at timestamptz,
  lifted_by_clerk_id text,
  lift_reason text,
  created_by_clerk_id text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_player_suspensions_player on public.player_suspensions(player_id, starts_at desc);

-- Update public_players view to exclude soft-deleted players & never leak PII
create or replace view public.public_players as
select
  id,
  handle,
  display_name,
  avatar_url,
  bio,
  primary_game_id,
  is_sample,
  created_at
from public.players
where deleted_at is null;

-- ----------------------------------------------------------------------------
-- 4. Team suspension & merge tracking
-- ----------------------------------------------------------------------------
alter table public.teams add column if not exists is_suspended boolean not null default false;
alter table public.teams add column if not exists suspended_until timestamptz;
alter table public.teams add column if not exists suspension_reason text;
alter table public.teams add column if not exists merged_into_team_id uuid references public.teams(id) on delete set null;

-- ----------------------------------------------------------------------------
-- 5. Tournament enhancements: waitlist, publish/hide, postpone, room secrets
-- ----------------------------------------------------------------------------
alter table public.tournaments add column if not exists waitlist_enabled boolean not null default true;
alter table public.tournaments add column if not exists is_hidden boolean not null default false;
alter table public.tournaments add column if not exists is_postponed boolean not null default false;
alter table public.tournaments add column if not exists postponed_reason text;
alter table public.tournaments add column if not exists results_locked boolean not null default false;
alter table public.tournaments add column if not exists results_published boolean not null default true;
alter table public.tournaments add column if not exists room_released boolean not null default false;
alter table public.tournaments add column if not exists room_released_at timestamptz;
alter table public.tournaments add column if not exists room_release_at timestamptz;
alter table public.tournaments add column if not exists room_revision int not null default 0;
alter table public.tournaments add column if not exists room_rules_reminder text;

-- Encrypted tournament-level room credentials (SERVICE ROLE ONLY)
create table if not exists public.tournament_room_secrets (
  tournament_id uuid primary key references public.tournaments(id) on delete cascade,
  room_id_encrypted text not null,
  room_password_encrypted text not null,
  room_revision int not null default 1,
  release_at timestamptz,
  rules_reminder text not null default '',
  delivery_mode text not null default 'include_credentials' check (delivery_mode in ('include_credentials', 'login_to_view')),
  updated_by_player_id uuid references public.players(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 6. Match room scheduling, revisions, and score locking/publishing
-- ----------------------------------------------------------------------------
alter table public.matches add column if not exists room_release_at timestamptz;
alter table public.matches add column if not exists room_revision int not null default 0;
alter table public.matches add column if not exists room_rules_reminder text;
alter table public.matches add column if not exists results_locked boolean not null default false;
alter table public.matches add column if not exists results_published boolean not null default true;

alter table public.match_room_secrets add column if not exists room_revision int not null default 1;
alter table public.match_room_secrets add column if not exists release_at timestamptz;
alter table public.match_room_secrets add column if not exists rules_reminder text not null default '';
alter table public.match_room_secrets add column if not exists delivery_mode text not null default 'include_credentials';

do $$ begin
  alter table public.match_room_secrets
    add constraint chk_match_room_delivery_mode check (delivery_mode in ('include_credentials', 'login_to_view'));
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- 7. Registration check-in & disqualification metadata
-- ----------------------------------------------------------------------------
alter table public.registrations add column if not exists checked_in_at timestamptz;
alter table public.registrations add column if not exists checked_in_by text;
alter table public.registrations add column if not exists disqualified_at timestamptz;
alter table public.registrations add column if not exists disqualified_reason text;

-- ----------------------------------------------------------------------------
-- 8. Score revisions (full history + reason + one-click undo)
-- ----------------------------------------------------------------------------
alter table public.scores add column if not exists adjustment_reason text;
alter table public.scores add column if not exists is_locked boolean not null default false;
alter table public.scores add column if not exists is_published boolean not null default true;

create table if not exists public.score_revisions (
  id uuid primary key default gen_random_uuid(),
  score_id uuid not null references public.scores(id) on delete cascade,
  tournament_id uuid not null,
  match_id uuid not null,
  team_id uuid not null,
  before_state jsonb,
  after_state jsonb not null,
  reason text not null default '',
  changed_by_clerk_id text not null,
  undone boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_score_revisions_score on public.score_revisions(score_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 9. Staff granular permissions & instant kill switch (SERVICE ROLE ONLY)
-- ----------------------------------------------------------------------------
create table if not exists public.staff_permissions (
  clerk_user_id text primary key,
  is_active boolean not null default true,
  expires_at timestamptz,
  permissions jsonb not null default '{}'::jsonb,
  allowed_tournament_ids uuid[],
  allowed_game_ids uuid[],
  notes text not null default '',
  updated_by_clerk_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_staff_permissions_updated_at on public.staff_permissions;
create trigger trg_staff_permissions_updated_at before update on public.staff_permissions
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 10. Background email queue & delivery logs (SERVICE ROLE ONLY)
--     NOTE: Never stores plaintext room passwords! Room jobs store only
--     room_revision & delivery_mode and decrypt inside the send worker.
-- ----------------------------------------------------------------------------
create table if not exists public.email_jobs (
  id uuid primary key default gen_random_uuid(),
  idempotency_key text not null unique,
  event_type text not null,
  recipient_email text not null,
  recipient_name text not null default '',
  recipient_player_id uuid references public.players(id) on delete set null,
  tournament_id uuid references public.tournaments(id) on delete set null,
  match_id uuid references public.matches(id) on delete set null,
  subject text not null,
  payload jsonb not null default '{}'::jsonb,
  status public.email_job_status not null default 'queued',
  attempts int not null default 0,
  max_attempts int not null default 3,
  next_attempt_at timestamptz not null default now(),
  last_error text,
  provider_message_id text,
  sent_at timestamptz,
  bounced_at timestamptz,
  created_by_clerk_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_email_jobs_updated_at on public.email_jobs;
create trigger trg_email_jobs_updated_at before update on public.email_jobs
for each row execute function public.set_updated_at();

create index if not exists idx_email_jobs_queue on public.email_jobs(status, next_attempt_at);
create index if not exists idx_email_jobs_tournament on public.email_jobs(tournament_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 11. Audit log enrichment & DB-level immutability (append-only)
-- ----------------------------------------------------------------------------
alter table public.audit_logs add column if not exists actor_role text;
alter table public.audit_logs add column if not exists ip_address text;
alter table public.audit_logs add column if not exists user_agent text;
alter table public.audit_logs add column if not exists is_sensitive boolean not null default false;
alter table public.audit_logs add column if not exists summary text;

create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'AUDIT_LOG_IMMUTABLE: audit_logs is strictly append-only and cannot be modified or deleted.';
end;
$$;

drop trigger if exists trg_audit_logs_immutable on public.audit_logs;
create trigger trg_audit_logs_immutable
before update or delete on public.audit_logs
for each row execute function public.prevent_audit_log_mutation();

-- ----------------------------------------------------------------------------
-- 12. Row Level Security: ENABLE & FORCE on ALL new tables (zero public access)
-- ----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'player_suspensions',
    'tournament_room_secrets',
    'score_revisions',
    'staff_permissions',
    'email_jobs'
  ]
  loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('alter table public.%I force row level security;', t);
  end loop;
end $$;

-- Ensure tournament_slot_counts excludes soft-deleted & hidden tournaments
create or replace view public.tournament_slot_counts as
select
  t.id as tournament_id,
  t.max_slots,
  count(r.id) filter (where r.status in ('pending', 'approved') and r.deleted_at is null)::int as used_slots,
  greatest(0, t.max_slots - count(r.id) filter (where r.status in ('pending', 'approved') and r.deleted_at is null)::int) as slots_left
from public.tournaments t
left join public.registrations r on r.tournament_id = t.id
where t.status <> 'draft' and t.deleted_at is null
group by t.id, t.max_slots;

revoke all on public.public_players from public, anon, authenticated;
grant select on public.public_players to service_role;

revoke all on public.tournament_slot_counts from public, anon, authenticated;
grant select on public.tournament_slot_counts to service_role;

-- Update RLS select policies so soft-deleted rows are never readable publicly
do $$
declare
  t text;
begin
  if to_regclass('public.tournaments') is not null then
    drop policy if exists tournaments_public_read on public.tournaments;
    create policy tournaments_public_read on public.tournaments for select to anon, authenticated
      using (status <> 'draft' and deleted_at is null and coalesce(is_hidden, false) = false);
  end if;
  if to_regclass('public.matches') is not null then
    drop policy if exists matches_public_read on public.matches;
    create policy matches_public_read on public.matches for select to anon, authenticated
      using (
        deleted_at is null and exists (
          select 1 from public.tournaments t
          where t.id = matches.tournament_id and t.status <> 'draft' and t.deleted_at is null
        )
      );
  end if;
  if to_regclass('public.scores') is not null then
    drop policy if exists scores_public_read on public.scores;
    create policy scores_public_read on public.scores for select to anon, authenticated
      using (
        deleted_at is null and coalesce(is_published, true) = true and exists (
          select 1 from public.tournaments t
          where t.id = scores.tournament_id and t.status <> 'draft' and t.deleted_at is null
        )
      );
  end if;
  foreach t in array array[
    'seasons',
    'home_banners',
    'home_sections',
    'partners',
    'season_standings',
    'media_videos',
    'social_links',
    'social_posts',
    'site_navigation',
    'legal_pages'
  ]
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists %I on public.%I;', t || '_public_read', t);
      execute format(
        'create policy %I on public.%I for select to anon, authenticated using (publish_status = ''published'' and is_visible = true and deleted_at is null);',
        t || '_public_read',
        t
      );
    end if;
  end loop;
end $$;


-- ============================================================================
-- SOURCE: 0006_sponsor_ads.sql
-- ============================================================================

-- ============================================================================
-- CHARMINAR ARENA — Top Sponsor & Ads Strip Migration (0006)
-- ============================================================================
-- Self-managed sponsor/ad bar items with scheduling, HTTPS-only links,
-- soft delete, FORCE RLS, and service-role-only impression/click counters.

create table if not exists public.sponsor_ads (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 100),
  label text not null default 'Sponsored' check (label in ('Sponsored', 'Ad')),
  copy_text text not null default '' check (char_length(copy_text) <= 180),
  link_url text not null check (link_url ~ '^https://[^\s]+$'),
  image_url text,
  cta_text text not null default 'Learn more' check (char_length(cta_text) <= 32),
  placement text not null default 'marquee' check (placement in ('marquee', 'banner')),
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  sort_order int not null default 0,
  impressions bigint not null default 0 check (impressions >= 0),
  clicks bigint not null default 0 check (clicks >= 0),
  deleted_at timestamptz,
  deleted_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_sponsor_ads_active_schedule
  on public.sponsor_ads (placement, sort_order)
  where is_active = true and deleted_at is null;

drop trigger if exists trg_sponsor_ads_updated_at on public.sponsor_ads;
create trigger trg_sponsor_ads_updated_at before update on public.sponsor_ads
for each row execute function public.set_updated_at();

alter table public.sponsor_ads enable row level security;
alter table public.sponsor_ads force row level security;

drop policy if exists sponsor_ads_public_read on public.sponsor_ads;
create policy sponsor_ads_public_read
  on public.sponsor_ads
  for select
  using (
    is_active = true
    and deleted_at is null
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at >= now())
  );

-- Atomic counter increment RPCs restricted strictly to service_role
create or replace function public.increment_sponsor_ad_impression(p_ad_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.sponsor_ads
  set impressions = impressions + 1
  where id = p_ad_id
    and is_active = true
    and deleted_at is null
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at >= now());
$$;

create or replace function public.increment_sponsor_ad_click(p_ad_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.sponsor_ads
  set clicks = clicks + 1
  where id = p_ad_id
    and is_active = true
    and deleted_at is null
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at >= now());
$$;

revoke all on function public.increment_sponsor_ad_impression(uuid) from public, anon, authenticated;
grant execute on function public.increment_sponsor_ad_impression(uuid) to service_role;

revoke all on function public.increment_sponsor_ad_click(uuid) from public, anon, authenticated;
grant execute on function public.increment_sponsor_ad_click(uuid) to service_role;


-- ============================================================================
-- SOURCE: 0004_seed_portal.sql
-- ============================================================================

-- ============================================================================
-- CHARMINAR ARENA — Portal Upgrade Sample Seed (0004)
-- ============================================================================
-- Run AFTER 0003_esports_portal.sql. All sample entries use Charminar Arena
-- original branding. Replace or edit everything directly in /admin.

-- Seasons / Competitive Splits
insert into public.seasons (id, slug, name, description, start_date, end_date, is_active, sort_order, is_visible, publish_status, is_sample)
values
  ('b0000000-0000-4000-8000-000000000001', 'season-1-2026', 'Deccan Vanguard', 'Flagship Hyderabad competitive split spanning Qualifiers, Semifinals, and Grand Finals across four titles.', now() - interval '15 days', now() + interval '60 days', true, 1, true, 'published', true),
  ('b0000000-0000-4000-8000-000000000002', 'season-2-2027', 'Golconda Masters', 'Upcoming championship split featuring invited squads and open qualifiers.', now() + interval '70 days', now() + interval '150 days', false, 2, true, 'published', true)
on conflict (slug) do nothing;

-- Attach existing sample tournaments to Deccan Vanguard with cup/stage metadata
update public.tournaments set season_id = 'b0000000-0000-4000-8000-000000000001', series_name = 'Charminar Crown', stage_label = 'Qualifiers', is_featured = true, sort_order = 1 where id = '50000000-0000-4000-8000-000000000001';
update public.tournaments set season_id = 'b0000000-0000-4000-8000-000000000001', series_name = 'Crimson Arch Open', stage_label = 'Semifinals', is_featured = true, sort_order = 2 where id = '50000000-0000-4000-8000-000000000002';
update public.tournaments set season_id = 'b0000000-0000-4000-8000-000000000001', series_name = 'Emerald Drop Cup', stage_label = 'Qualifiers', is_featured = true, sort_order = 3 where id = '50000000-0000-4000-8000-000000000003';
update public.tournaments set season_id = 'b0000000-0000-4000-8000-000000000001', series_name = 'Skyfall Clash', stage_label = 'Finals', is_featured = false, sort_order = 4 where id = '50000000-0000-4000-8000-000000000004';

-- Announcement Hero Banners (Slider)
insert into public.home_banners (id, eyebrow, headline, subheadline, image_url, link_url, cta_label, cta_url, secondary_cta_label, secondary_cta_url, sort_order, is_visible, publish_status, is_sample)
values
  ('c0000000-0000-4000-8000-000000000001', 'HYDERABAD · FLAGSHIP OPEN', 'Rule Your Night Esports Arena', 'Four minarets. Four titles. Free entry across BGMI, COD:M, Free Fire MAX & Farlight 84.', '/art/hero-squad.jpg', '/tournaments', 'Register now', '/tournaments', 'Explore 3D Arena', '#3d', 1, true, 'published', true),
  ('c0000000-0000-4000-8000-000000000002', 'QUALIFIERS OPEN', 'Night Crown BGMI Cup', '16 Hyderabad squads battle across Erangel, Miramar & Sanhok. Sample announcement banner.', '/art/card-bgmi.jpg', '/tournaments/hyderabad-night-crown-bgmi-s1', 'Register now', '/register/hyderabad-night-crown-bgmi-s1', 'View Details', '/tournaments/hyderabad-night-crown-bgmi-s1', 2, true, 'published', true),
  ('c0000000-0000-4000-8000-000000000003', 'LIVE INVITATIONAL', 'Crimson Arch COD:M Finals', 'Best-of-3 Search & Destroy elimination bracket live tonight. Sample announcement banner.', '/art/card-codm.jpg', '/brackets', 'View Brackets', '/brackets', 'Latest Results', '#results', 3, true, 'published', true)
on conflict (id) do nothing;

-- Editable Home Sections Registry
insert into public.home_sections (section_key, eyebrow, title, subtitle, cta_label, cta_href, sort_order, is_visible, publish_status)
values
  ('hero', 'FLAGSHIP OPEN', 'Announcement Hero', 'Full-bleed banner slider with active tournament cards.', 'Register now', '/tournaments', 1, true, 'published'),
  ('countdown', 'NEXT LOBBY LOCK', 'Next Tournament Countdown', 'Live IST countdown to the next scheduled drop.', 'Lock Slot', '/tournaments', 2, true, 'published'),
  ('partners', 'FEATURED ROSTERS', 'Partner Teams & Sponsors', 'Featured competing organizations and community supporters.', 'All Teams', '/teams', 3, true, 'published'),
  ('standings', 'ROAD TO FINALS', 'Season Points Standings', 'Switch events and game tabs to track cumulative championship points.', 'Full Leaderboards', '/leaderboards', 4, true, 'published'),
  ('results', 'MATCH CENTER', 'Latest Match Results', 'Filter by tournament, stage, and match to inspect placement and kills.', 'Brackets', '/brackets', 5, true, 'published'),
  ('series', 'COMPETITIVE ROADMAP', 'Splits & Tournament Stages', 'Qualifiers, Semifinals, and Grand Finals grouped by championship split.', 'All Tournaments', '/tournaments', 6, true, 'published'),
  ('games', 'FOUR MINARETS', 'Competitive Titles', 'Pick a game title to browse upcoming lobbies and rulesets.', 'Browse All', '/tournaments', 7, true, 'published'),
  ('media', 'HIGHLIGHTS & VODS', 'Media & Videos', 'Watch tournament replays and highlights filtered by game.', 'All Media', '/media', 8, true, 'published'),
  ('news', 'DISPATCHES', 'Latest News', 'Official announcements, rule updates, and platform patches.', 'All News', '/news', 9, true, 'published'),
  ('social', 'COMMUNITY FEED', 'Follow Charminar Arena', 'Latest updates across YouTube, Instagram, X, and Discord.', 'Contact Desk', '/contact', 10, true, 'published'),
  ('gallery', 'VISUAL ARCHIVE', 'Gallery Archive', 'Key art and stage posters from Deccan Vanguard.', 'Open Gallery', '/gallery', 11, true, 'published'),
  ('how_to_join', 'PROTOCOL', 'How To Join', 'Create an account, pick a lobby, submit your squad, and check My Matches.', null, null, 12, true, 'published'),
  ('contact', 'HYDERABAD ORGANIZERS', 'Hosting a College Scrim or LAN Final?', 'Contact the operations desk for custom brackets or venue support.', 'Contact Desk', '/contact', 13, true, 'published')
on conflict (section_key) do nothing;

-- Partner Teams & Sponsors
insert into public.partners (id, name, kind, badge_text, link_url, team_id, sort_order, is_visible, publish_status, is_sample)
values
  ('d0000000-0000-4000-8000-000000000001', 'Deccan Ronin', 'partner_team', 'DRN', '/teams/deccan-ronin', '40000000-0000-4000-8000-000000000001', 1, true, 'published', true),
  ('d0000000-0000-4000-8000-000000000002', 'Charminar Vanguard', 'partner_team', 'CMV', '/teams/charminar-vanguard', '40000000-0000-4000-8000-000000000002', 2, true, 'published', true),
  ('d0000000-0000-4000-8000-000000000003', 'Golconda Crimson', 'partner_team', 'GLC', '/teams/golconda-crimson', '40000000-0000-4000-8000-000000000003', 3, true, 'published', true),
  ('d0000000-0000-4000-8000-000000000004', 'Pearl City Pulse', 'partner_team', 'PCP', '/teams/pearl-city-pulse', '40000000-0000-4000-8000-000000000004', 4, true, 'published', true),
  ('d0000000-0000-4000-8000-000000000005', 'Old City LAN Hub [Sample]', 'sponsor', 'OCLH', '/contact', null, 5, true, 'published', true),
  ('d0000000-0000-4000-8000-000000000006', 'Deccan Fiber Gaming [Sample]', 'sponsor', 'DFG', '/contact', null, 6, true, 'published', true)
on conflict (id) do nothing;

-- Season Standings (multi-event & multi-game tabs)
insert into public.season_standings (id, season_id, game_id, series_name, team_id, team_name, team_tag, season_points, matches_played, wins, kills, sort_order, is_visible, publish_status, is_sample)
values
  ('e0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Charminar Crown', '40000000-0000-4000-8000-000000000001', 'Deccan Ronin', 'DRN', 124, 6, 3, 44, 1, true, 'published', true),
  ('e0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Charminar Crown', '40000000-0000-4000-8000-000000000003', 'Golconda Crimson', 'GLC', 108, 6, 2, 37, 2, true, 'published', true),
  ('e0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'Crimson Arch Open', '40000000-0000-4000-8000-000000000002', 'Charminar Vanguard', 'CMV', 95, 5, 3, 31, 1, true, 'published', true),
  ('e0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'Emerald Drop Cup', '40000000-0000-4000-8000-000000000003', 'Golconda Crimson', 'GLC', 88, 4, 2, 29, 1, true, 'published', true),
  ('e0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', 'Skyfall Clash', '40000000-0000-4000-8000-000000000004', 'Pearl City Pulse', 'PCP', 82, 4, 2, 26, 1, true, 'published', true)
on conflict (id) do nothing;

-- Media Videos (valid YouTube URLs — replace with your own channel videos in /admin!)
insert into public.media_videos (id, title, description, youtube_url, youtube_video_id, game_id, tournament_id, category, published_at, sort_order, is_visible, publish_status, is_sample)
values
  ('f0000000-0000-4000-8000-000000000001', 'Deccan Vanguard Reveal Teaser [Sample Slot]', 'Replace this sample slot in Admin -> Media with your official Charminar Arena YouTube upload.', 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', 'aqz-KE-bpKQ', '10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', 'Highlights', now() - interval '2 days', 1, true, 'published', true),
  ('f0000000-0000-4000-8000-000000000002', 'COD:M Semifinals Replay Slot [Sample Slot]', 'Replace with your own Search & Destroy match VOD from YouTube.', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ', '10000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000002', 'VOD', now() - interval '4 days', 2, true, 'published', true),
  ('f0000000-0000-4000-8000-000000000003', 'Free Fire MAX Highlights Slot [Sample Slot]', 'Replace with your official YouTube highlight reel.', 'https://www.youtube.com/watch?v=M7lc1UVf-VE', 'M7lc1UVf-VE', '10000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000003', 'Popular', now() - interval '6 days', 3, true, 'published', true)
on conflict (id) do nothing;

-- Social Links (editable in /admin)
insert into public.social_links (id, platform, label, handle, url, sort_order, is_visible, publish_status)
values
  ('f1000000-0000-4000-8000-000000000001', 'youtube', 'YouTube', '@CharminarArena', 'https://youtube.com', 1, true, 'published'),
  ('f1000000-0000-4000-8000-000000000002', 'instagram', 'Instagram', '@charminararena', 'https://instagram.com', 2, true, 'published'),
  ('f1000000-0000-4000-8000-000000000003', 'x', 'X (Twitter)', '@CharminarArena', 'https://x.com', 3, true, 'published'),
  ('f1000000-0000-4000-8000-000000000004', 'discord', 'Discord', 'Charminar Arena HQ', 'https://discord.com', 4, true, 'published')
on conflict (id) do nothing;

-- Featured Social Posts
insert into public.social_posts (id, platform, author_handle, caption, image_url, post_url, posted_at, sort_order, is_visible, publish_status, is_sample)
values
  ('f2000000-0000-4000-8000-000000000001', 'instagram', '@charminararena', 'Deccan Vanguard Hyderabad registrations are live! Free entry across all 4 minarets. [Sample Post]', '/art/card-bgmi.jpg', 'https://instagram.com', now() - interval '1 day', 1, true, 'published', true),
  ('f2000000-0000-4000-8000-000000000002', 'x', '@CharminarArena', 'Match lobby rooms unlock exclusively inside My Matches after admin approval. Fair play first. [Sample Post]', '/art/card-codm.jpg', 'https://x.com', now() - interval '2 days', 2, true, 'published', true),
  ('f2000000-0000-4000-8000-000000000003', 'youtube', '@CharminarArena', 'Subscribe for full Grand Finals live streams, highlight cuts, and MVP breakdowns. [Sample Post]', '/art/card-ffmax.jpg', 'https://youtube.com', now() - interval '3 days', 3, true, 'published', true)
on conflict (id) do nothing;

-- CMS Navigation & Footer Links
insert into public.site_navigation (id, location, label, href, sort_order, is_visible, publish_status)
values
  ('f3000000-0000-4000-8000-000000000001', 'header', 'Home', '/', 1, true, 'published'),
  ('f3000000-0000-4000-8000-000000000002', 'header', 'Tournaments', '/tournaments', 2, true, 'published'),
  ('f3000000-0000-4000-8000-000000000003', 'header', 'Leaderboards', '/leaderboards', 3, true, 'published'),
  ('f3000000-0000-4000-8000-000000000004', 'header', 'Brackets', '/brackets', 4, true, 'published'),
  ('f3000000-0000-4000-8000-000000000005', 'header', 'Teams', '/teams', 5, true, 'published'),
  ('f3000000-0000-4000-8000-000000000006', 'header', 'Players', '/players', 6, true, 'published'),
  ('f3000000-0000-4000-8000-000000000007', 'header', 'Media', '/media', 7, true, 'published'),
  ('f3000000-0000-4000-8000-000000000008', 'header', 'News', '/news', 8, true, 'published'),
  ('f3000000-0000-4000-8000-000000000009', 'footer_arena', 'Tournaments', '/tournaments', 1, true, 'published'),
  ('f3000000-0000-4000-8000-000000000010', 'footer_arena', 'Leaderboards', '/leaderboards', 2, true, 'published'),
  ('f3000000-0000-4000-8000-000000000011', 'footer_arena', 'Brackets', '/brackets', 3, true, 'published'),
  ('f3000000-0000-4000-8000-000000000012', 'footer_arena', 'Schedule (IST)', '/schedule', 4, true, 'published'),
  ('f3000000-0000-4000-8000-000000000013', 'footer_arena', 'Teams & Players', '/teams', 5, true, 'published'),
  ('f3000000-0000-4000-8000-000000000014', 'footer_arena', 'Media & Videos', '/media', 6, true, 'published'),
  ('f3000000-0000-4000-8000-000000000015', 'footer_legal', 'Privacy Policy', '/privacy', 1, true, 'published'),
  ('f3000000-0000-4000-8000-000000000016', 'footer_legal', 'Terms of Service', '/terms', 2, true, 'published'),
  ('f3000000-0000-4000-8000-000000000017', 'footer_legal', 'Cookie Policy', '/cookies', 3, true, 'published'),
  ('f3000000-0000-4000-8000-000000000018', 'footer_legal', 'Contact', '/contact', 4, true, 'published')
on conflict (id) do nothing;

-- CMS Legal Pages
insert into public.legal_pages (slug, title, subtitle, body_md, effective_date, sort_order, is_visible, publish_status)
values
  ('privacy', 'Privacy Policy', 'How Charminar Arena protects personal data, minor participants, and room credentials.', E'### 1. Data We Collect\nWe use Clerk for authentication and never store or handle account passwords ourselves. Tournament registration collects team name, in-game names, in-game IDs, and captain phone strictly for lobby verification.\n\n### 2. Strictly Private Fields\nPhone numbers, emails, and guardian names are never displayed publicly. Room passwords are encrypted at rest using AES-256-GCM and decrypted solely for approved participants after release.\n\n### 3. Players Under 18\nParticipants under 18 must declare minor status and provide parent or guardian consent before registering.\n\n### 4. Data Rights\nSigned-in users can submit a deletion and anonymization request anytime on this page.', '2026-12-01', 1, true, 'published'),
  ('terms', 'Terms of Service', 'Rules for fair participation on Charminar Arena.', E'### 1. Eligibility & Conduct\nCharminar Arena hosts community esports competitions near Hyderabad. Cheating, emulators (where banned), account sharing, harassment, or exploiting bugs results in immediate disqualification.\n\n### 2. Registration Integrity\nEach player and in-game ID may appear on only one active roster per tournament. Captains must ensure accurate details and guardian consent where required.\n\n### 3. Free Entry Events\nCurrent open tournaments carry free entry (₹0). No payment is collected by this platform.\n\n### 4. Independent Platform\nCharminar Arena is not affiliated with or endorsed by KRAFTON, Activision, Garena, or Farlight Games.', '2026-12-01', 2, true, 'published'),
  ('cookies', 'Cookie Policy', 'How essential cookies, preferences, and optional YouTube embeds behave.', E'### 1. Essential Cookies\nAuthentication sessions (via Clerk) and CSRF protection require essential cookies to keep your account secure. These cannot be disabled while signed in.\n\n### 2. Preference Storage\nYour device stores Lite/3D display mode, Music/SFX mute states, and cookie consent choices locally in your browser.\n\n### 3. Optional Media Embeds (YouTube)\nVideos use privacy-enhanced `youtube-nocookie.com` embeds. When YouTube embeds are toggled off in Cookie Settings, video cards display a static preview until you click to load.', '2026-12-01', 3, true, 'published')
on conflict (slug) do nothing;

-- Flag first news item as featured with tags
update public.news set is_featured = true, related_tags = array['deccan-vanguard','hyderabad','open'] where slug = 'season-1-hyderabad-circuit-announced';
update public.news set related_tags = array['rules','safety','fair-play'] where slug = 'guardian-consent-and-fair-play-policy';
update public.news set related_tags = array['platform','hyderabad'] where slug = 'lite-mode-low-end-android-update';


-- Reload the PostgREST schema cache immediately so /admin saves work with zero SQL errors
notify pgrst, 'reload schema';
