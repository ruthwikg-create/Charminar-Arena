-- ============================================================================
-- 0008 — Achievement trophies
-- Awards/medals attachable to a player and/or a team. Each row can repeat a
-- badge type with a count multiplier (x2, x3, …) and carries a reason shown on
-- hover. Idempotent — safe to run multiple times.
-- ============================================================================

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

drop policy if exists trophies_public_read on public.trophies;
create policy trophies_public_read
  on public.trophies
  for select to anon, authenticated
  using (publish_status = 'published' and is_visible = true and deleted_at is null);

notify pgrst, 'reload schema';
