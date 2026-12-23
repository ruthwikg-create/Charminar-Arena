-- ============================================================================
-- 0007 — Player career cards
-- Adds editable public-profile fields: in-game identity, career stats, and
-- social links. Idempotent — safe to run multiple times.
-- ============================================================================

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

-- Recreate the public-safe player view with the new career fields (never leaks PII)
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
  is_sample,
  created_at
from public.players
where deleted_at is null;

revoke all on public.public_players from public, anon, authenticated;
grant select on public.public_players to service_role;
