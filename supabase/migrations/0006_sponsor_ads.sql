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
