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
