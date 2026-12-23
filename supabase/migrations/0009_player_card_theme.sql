-- ============================================================================
-- 0009 — Animated player card themes
-- Adds an optional animated skin key to player profiles. `default` keeps the
-- classic (non-animated) card. Idempotent — safe to run multiple times.
-- ============================================================================

alter table public.players add column if not exists card_theme text not null default 'default';

-- Recreate the public-safe player view with the new skin field (never leaks PII)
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
  is_sample,
  created_at
from public.players
where deleted_at is null;

revoke all on public.public_players from public, anon, authenticated;
grant select on public.public_players to service_role;

notify pgrst, 'reload schema';
