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
