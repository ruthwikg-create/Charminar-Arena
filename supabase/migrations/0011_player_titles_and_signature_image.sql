-- ============================================================================
-- 0011 — Player special titles + PNG signature image
--
-- Adds two additive, nullable columns to `public.players`:
--   * title          — an admin/special title shown on the profile (e.g.
--                      "Charminar Arena Admin"). Free text, validated in-app
--                      against the catalog in `src/lib/titles.ts`.
--   * signature_url  — a public URL to an uploaded PNG/JPEG/WebP signature
--                      image (stored in the `arena-media` bucket under
--                      `signatures/`). Shown instead of the text signature.
--
-- Also recreates the public-safe `public_players` view so both columns are
-- exposed to the public profile pages. Idempotent and safe to re-run.
-- ============================================================================

alter table public.players add column if not exists title text;
alter table public.players add column if not exists signature_url text;

-- Give every existing Super Admin the platform's own title so it shows on their
-- profile automatically (they can still switch to another special title later).
update public.players
   set title = 'charminar-arena-admin'
 where role = 'admin'
   and (title is null or title = '');

-- ---------------------------------------------------------------------------
-- Recreate the public-safe player view (never leaks PII)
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
  signature_url,
  card_theme,
  signature_font,
  title,
  is_sample,
  created_at
from public.players
where deleted_at is null;

revoke all on public.public_players from public, anon, authenticated;
grant select on public.public_players to service_role;

notify pgrst, 'reload schema';
