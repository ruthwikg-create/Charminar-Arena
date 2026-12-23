-- ============================================================================
-- CHARMINAR ARENA — ALL-IN-ONE IDEMPOTENT SUPABASE SETUP
-- Includes: 0003_esports_portal + 0004_seed_portal (non-anime Figma artwork)
--         + 0005_admin_rbac_rooms_email_audit + 0006_sponsor_ads
--
-- SAFE TO RUN MULTIPLE TIMES: NEVER drops tables or deletes existing data.
-- Paste this entire file into Supabase SQL Editor -> Run.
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
    'legal_pages',
    'trophies'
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

-- Player career card fields (in-game identity, stats, social links)
alter table public.players add column if not exists in_game_name text;
alter table public.players add column if not exists in_game_id text;
alter table public.players add column if not exists kills int not null default 0 check (kills >= 0);
alter table public.players add column if not exists deaths int not null default 0 check (deaths >= 0);
alter table public.players add column if not exists matches_played int not null default 0 check (matches_played >= 0);
alter table public.players add column if not exists instagram_url text;
alter table public.players add column if not exists youtube_url text;
alter table public.players add column if not exists x_url text;
alter table public.players add column if not exists discord_handle text;
alter table public.players add column if not exists twitch_url text;
alter table public.players add column if not exists signature text;
alter table public.players add column if not exists signature_url text;
alter table public.players add column if not exists card_theme text not null default 'default';
alter table public.players add column if not exists signature_font text not null default 'classic';
alter table public.players add column if not exists title text;

-- Give every existing Super Admin the platform's own title by default.
update public.players
   set title = 'charminar-arena-admin'
 where role = 'admin'
   and (title is null or title = '');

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
drop view if exists public.public_players;
create view public.public_players as
select
  id,
  handle,
  display_name,
  avatar_url,
  bio,
  primary_game_id,
  in_game_name,
  in_game_id,
  kills,
  deaths,
  matches_played,
  instagram_url,
  youtube_url,
  x_url,
  discord_handle,
  twitch_url,
  signature,
  signature_url,
  card_theme,
  signature_font,
  title,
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
    'legal_pages',
    'trophies'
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
-- CHARMINAR ARENA — Achievement Trophies Migration (0008)
-- ============================================================================
-- Awards/medals attachable to a player and/or a team. Each row can repeat a
-- badge type with a count multiplier (x2, x3, …) and carries a hover reason.

create table if not exists public.trophies (
  id uuid primary key default gen_random_uuid(),
  player_id uuid references public.players(id) on delete cascade,
  team_id uuid references public.teams(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 80),
  reason text not null default '' check (char_length(reason) <= 400),
  icon_key text not null default 'champion',
  count int not null default 1 check (count between 1 and 99),
  sort_order int not null default 0,
  is_visible boolean not null default true,
  publish_status public.publish_status not null default 'published',
  is_sample boolean not null default false,
  deleted_at timestamptz,
  deleted_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trophies_target_chk check (player_id is not null or team_id is not null)
);

create index if not exists idx_trophies_player on public.trophies (player_id, sort_order)
  where deleted_at is null;
create index if not exists idx_trophies_team on public.trophies (team_id, sort_order)
  where deleted_at is null;

drop trigger if exists trg_trophies_updated_at on public.trophies;
create trigger trg_trophies_updated_at before update on public.trophies
for each row execute function public.set_updated_at();

alter table public.trophies enable row level security;
alter table public.trophies force row level security;

-- Player-owned trophy showcase control (admin still awards the trophy itself)
alter table public.trophies add column if not exists hidden_by_player boolean not null default false;
alter table public.trophies add column if not exists player_sort int;

drop policy if exists trophies_public_read on public.trophies;
create policy trophies_public_read
  on public.trophies
  for select to anon, authenticated
  using (publish_status = 'published' and is_visible = true and hidden_by_player = false and deleted_at is null);

-- ----------------------------------------------------------------------------
-- Badge / role catalog (admin-managed) + badges granted to players
-- ----------------------------------------------------------------------------
create table if not exists public.badges (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  label text not null check (char_length(label) between 2 and 40),
  description text not null default '' check (char_length(description) <= 400),
  category text not null default 'custom' check (category in ('role', 'weapon', 'achievement', 'custom')),
  icon_key text not null default 'award',
  tone text not null default 'gold',
  is_active boolean not null default true,
  sort_order int not null default 0,
  is_sample boolean not null default false,
  deleted_at timestamptz,
  deleted_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_badges_category on public.badges (category, sort_order)
  where deleted_at is null;

drop trigger if exists trg_badges_updated_at on public.badges;
create trigger trg_badges_updated_at before update on public.badges
for each row execute function public.set_updated_at();

alter table public.badges enable row level security;
alter table public.badges force row level security;

drop policy if exists badges_public_read on public.badges;
create policy badges_public_read
  on public.badges
  for select to anon, authenticated
  using (is_active = true and deleted_at is null);

create table if not exists public.player_badges (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  badge_id uuid not null references public.badges(id) on delete cascade,
  is_visible boolean not null default true,
  sort_order int not null default 0,
  awarded_by text,
  is_sample boolean not null default false,
  deleted_at timestamptz,
  deleted_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (player_id, badge_id)
);

create index if not exists idx_player_badges_player on public.player_badges (player_id, sort_order)
  where deleted_at is null;
create index if not exists idx_player_badges_badge on public.player_badges (badge_id)
  where deleted_at is null;

drop trigger if exists trg_player_badges_updated_at on public.player_badges;
create trigger trg_player_badges_updated_at before update on public.player_badges
for each row execute function public.set_updated_at();

alter table public.player_badges enable row level security;
alter table public.player_badges force row level security;

drop policy if exists player_badges_public_read on public.player_badges;
create policy player_badges_public_read
  on public.player_badges
  for select to anon, authenticated
  using (is_visible = true and deleted_at is null);

insert into public.badges (slug, label, description, category, icon_key, tone, sort_order)
values
  ('captain',        'Captain',            'Leads the squad, calls the strategy and owns the shot-calling.',       'role',   'crown',            'gold',    10),
  ('supporter',      'Supporter',          'Backs up the squad with utility, revives and map control.',            'role',   'shield',           'teal',    20),
  ('nader',          'Nader',              'Utility specialist — grenades, smokes and area denial.',               'role',   'bomb',             'crimson', 30),
  ('healer',         'Healer',             'Keeps the squad alive — revives, heals and holds the backline.',       'role',   'heart-handshake',  'teal',    35),
  ('rusher',         'Rusher',             'Entry fragger who breaks open the site and takes first contact.',      'role',   'zap',              'magenta', 40),
  ('role-sniper',    'Sniper',             'Holds long angles and wins the opening pick with the big gun.',        'role',   'crosshair',        'violet',  50),
  ('weapon-sniper',  'Sniper Rifle',       'Specialist with bolt-action and DMR marksman rifles.',                 'weapon', 'weapon-sniper',    'violet',  110),
  ('weapon-ar',      'Assault Rifle (AR)', 'Specialist with assault rifles — the all-round workhorse.',            'weapon', 'weapon-ar',        'gold',    120),
  ('weapon-smg',     'SMG',                'Specialist with sub-machine guns — close-range aggression.',           'weapon', 'weapon-smg',       'crimson', 130),
  ('weapon-shotgun', 'Shotgun',            'Specialist with shotguns — brutal inside buildings.',                  'weapon', 'weapon-shotgun',   'bronze',  140),
  ('weapon-pistol',  'Pistol',             'Specialist with sidearms — deadly in pistol rounds.',                  'weapon', 'weapon-pistol',    'silver',  150),
  ('weapon-lmg',     'LMG',                'Specialist with light machine guns — suppressive fire.',               'weapon', 'weapon-lmg',       'teal',    160),
  ('weapon-launcher','Launcher',           'Specialist with rocket launchers and heavy explosives.',               'weapon', 'weapon-launcher',  'ember',   170)
on conflict (slug) do nothing;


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
  ('c0000000-0000-4000-8000-000000000001', 'EVERY MATCH. EVERY MOMENT. LEGENDARY.', 'Battle Beyond Limits', 'Four minarets. Four titles. Free entry across BGMI, COD:M, Free Fire MAX & Farlight 84.', '/img/hero.jpg', '/tournaments', 'Register now', '/tournaments', 'Watch Live', '/schedule', 1, true, 'published', true),
  ('c0000000-0000-4000-8000-000000000002', 'QUALIFIERS OPEN', 'Night Crown BGMI Cup', '16 Hyderabad squads battle across Erangel, Miramar & Sanhok. Sample announcement banner.', '/img/banner.jpg', '/tournaments/hyderabad-night-crown-bgmi-s1', 'Register now', '/register/hyderabad-night-crown-bgmi-s1', 'View Details', '/tournaments/hyderabad-night-crown-bgmi-s1', 2, true, 'published', true),
  ('c0000000-0000-4000-8000-000000000003', 'LIVE INVITATIONAL', 'Crimson Arch COD:M Finals', 'Best-of-3 Search & Destroy elimination bracket live tonight. Sample announcement banner.', '/img/banner.jpg', '/brackets', 'View Brackets', '/brackets', 'Latest Results', '#results', 3, true, 'published', true)
on conflict (id) do nothing;

-- Editable Home Sections Registry
insert into public.home_sections (section_key, eyebrow, title, subtitle, cta_label, cta_href, sort_order, is_visible, publish_status)
values
  ('hero', 'FLAGSHIP OPEN', 'Announcement Hero', 'Full-bleed banner slider with active tournament cards.', 'Register now', '/tournaments', 1, true, 'published'),
  ('countdown', 'NEXT LOBBY LOCK', 'Next Tournament Countdown', 'Live IST countdown to the next scheduled drop.', 'Lock Slot', '/tournaments', 2, true, 'published'),
  ('partners', 'FEATURED ROSTERS', 'Partner Teams and Sponsors', 'Featured competing organizations and community supporters.', 'All Teams', '/teams', 3, true, 'published'),
  ('standings', 'ROAD TO FINALS', 'Points Standings', 'Switch events and game tabs to track cumulative championship points.', 'Full Leaderboards', '/leaderboards', 4, true, 'published'),
  ('results', 'MATCH CENTER', 'Latest Match Results', 'Filter by tournament, stage, and match to inspect placement and kills.', 'Brackets', '/brackets', 5, true, 'published'),
  ('series', 'COMPETITIVE ROADMAP', 'Tournament Roadmap', 'Qualifiers, Semifinals, and Grand Finals grouped by championship split.', 'All Tournaments', '/tournaments', 6, true, 'published'),
  ('games', 'FOUR MINARETS', 'Play Your Game', 'Pick a game title to browse upcoming lobbies and rulesets.', 'Browse All', '/tournaments', 7, true, 'published'),
  ('media', 'HIGHLIGHTS & VODS', 'Media', 'Watch tournament replays and highlights filtered by game.', 'All Media', '/media', 8, true, 'published'),
  ('news', 'DISPATCHES', 'Latest News', 'Official announcements, rule updates, and platform patches.', 'All News', '/news', 9, true, 'published'),
  ('social', 'COMMUNITY FEED', 'Social', 'Latest updates across YouTube, Instagram, X, and Discord.', 'Contact Desk', '/contact', 10, true, 'published'),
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
  ('f2000000-0000-4000-8000-000000000001', 'instagram', '@charminararena', 'Deccan Vanguard Hyderabad registrations are live! Free entry across all 4 minarets. [Sample Post]', '/img/banner.jpg', 'https://instagram.com', now() - interval '1 day', 1, true, 'published', true),
  ('f2000000-0000-4000-8000-000000000002', 'x', '@CharminarArena', 'Match lobby rooms unlock exclusively inside My Matches after admin approval. Fair play first. [Sample Post]', '/img/banner.jpg', 'https://x.com', now() - interval '2 days', 2, true, 'published', true),
  ('f2000000-0000-4000-8000-000000000003', 'youtube', '@CharminarArena', 'Subscribe for full Grand Finals live streams, highlight cuts, and MVP breakdowns. [Sample Post]', '/img/banner.jpg', 'https://youtube.com', now() - interval '3 days', 3, true, 'published', true)
on conflict (id) do nothing;

-- CMS Navigation & Footer Links (header links match requested layout; footer keeps legal links only)
insert into public.site_navigation (id, location, label, href, sort_order, is_visible, publish_status)
values
  ('f3000000-0000-4000-8000-000000000001', 'header', 'Home', '/', 1, true, 'published'),
  ('f3000000-0000-4000-8000-000000000002', 'header', 'Tournaments', '/tournaments', 2, true, 'published'),
  ('f3000000-0000-4000-8000-000000000003', 'header', 'Leaderboards', '/leaderboards', 3, true, 'published'),
  ('f3000000-0000-4000-8000-000000000004', 'header', 'Brackets', '/brackets', 4, true, 'published'),
  ('f3000000-0000-4000-8000-000000000005', 'header', 'Schedule (IST)', '/schedule', 5, true, 'published'),
  ('f3000000-0000-4000-8000-000000000006', 'header', 'Teams', '/teams', 6, true, 'published'),
  ('f3000000-0000-4000-8000-000000000019', 'header', 'Players', '/players', 7, true, 'published'),
  ('f3000000-0000-4000-8000-000000000007', 'header', 'Media', '/media', 8, true, 'published'),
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

-- Achievement Trophies (sample cabinet — replace or add your own in /admin)
insert into public.trophies (id, player_id, team_id, title, reason, icon_key, count, sort_order, is_visible, publish_status, is_sample)
values
  ('a0000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', null, 'Man of the Match', 'Awarded for carrying Deccan Ronin to a Night Crown BGMI Cup lobby win with 11 kills.', 'man_of_the_match', 3, 1, true, 'published', true),
  ('a0000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', null, 'Top of Leaderboard', 'Finished #1 on the Charminar Crown season leaderboard for total points.', 'top_leaderboard', 1, 2, true, 'published', true),
  ('a0000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000004', null, 'Most Kills', 'Led the lobby for eliminations across a full match day with 24 kills.', 'most_kills', 2, 1, true, 'published', true),
  ('a0000000-0000-4000-8000-000000000004', null, '40000000-0000-4000-8000-000000000001', 'Champion', 'Won the Charminar Crown BGMI Series 1 Grand Finals.', 'champion', 1, 1, true, 'published', true),
  ('a0000000-0000-4000-8000-000000000005', null, '40000000-0000-4000-8000-000000000003', 'Win Streak', 'Three consecutive lobby wins during the Emerald Drop Cup qualifiers.', 'streak', 3, 2, true, 'published', true)
on conflict (id) do nothing;


-- Reload PostgREST schema cache immediately so /admin saves work right away with zero SQL errors
notify pgrst, 'reload schema';
