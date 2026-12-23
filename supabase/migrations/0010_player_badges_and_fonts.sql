-- ============================================================================
-- 0010 — Signature fonts, player badges & roles, trophy showcase control
--
-- Adds:
--   * players.signature_font   — cursive signature font key (default 'classic')
--   * trophies.hidden_by_player / trophies.player_sort — player-owned show/hide
--     and ordering of trophies they have already earned (admin still awards them)
--   * badges                   — admin-managed badge/role catalog (categories:
--                                role, weapon, achievement, custom)
--   * player_badges            — badges granted to a player, with a player-owned
--                                visibility flag. Admin grants/revokes; the
--                                player may only show/hide.
--
-- Idempotent — safe to run multiple times.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Signature fonts
-- ---------------------------------------------------------------------------
alter table public.players add column if not exists signature_font text not null default 'classic';

-- ---------------------------------------------------------------------------
-- 2. Trophies: player-owned visibility + ordering
-- ---------------------------------------------------------------------------
alter table public.trophies add column if not exists hidden_by_player boolean not null default false;
alter table public.trophies add column if not exists player_sort int;

drop policy if exists trophies_public_read on public.trophies;
create policy trophies_public_read
  on public.trophies
  for select to anon, authenticated
  using (publish_status = 'published' and is_visible = true and hidden_by_player = false and deleted_at is null);

-- ---------------------------------------------------------------------------
-- 3. Badge / role catalog
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 4. Badges granted to players (admin grants/revokes; player toggles visibility)
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 5. Seed the role & weapon badge catalog (idempotent by slug)
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 6. Recreate the public-safe player view with the signature font
--    (drop + create so column order is fully controlled; never leaks PII)
-- ---------------------------------------------------------------------------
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
  card_theme,
  signature_font,
  is_sample,
  created_at
from public.players
where deleted_at is null;

revoke all on public.public_players from public, anon, authenticated;
grant select on public.public_players to service_role;

notify pgrst, 'reload schema';
