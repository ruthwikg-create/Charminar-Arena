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
