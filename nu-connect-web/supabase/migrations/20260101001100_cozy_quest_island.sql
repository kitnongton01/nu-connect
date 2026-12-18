create table if not exists public.player_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stars integer not null default 30 check (stars >= 0),
  pearls integer not null default 5 check (pearls >= 0),
  xp integer not null default 0 check (xp >= 0),
  level integer not null default 1 check (level >= 1),
  active_island_id text not null default 'island_nu_pond',
  placed_props jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.quests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  creator_id uuid references auth.users(id) on delete set null,
  creator_nickname text not null default '',
  title text not null check (char_length(trim(title)) between 1 and 80),
  category text not null default 'study',
  size text not null default 'light',
  encouragement_note text not null default '',
  reward_stars integer not null default 20 check (reward_stars between 0 and 100),
  reward_pearls integer not null default 0 check (reward_pearls between 0 and 50),
  reward_xp integer not null default 30 check (reward_xp between 0 and 200),
  is_pinned boolean not null default false,
  status text not null default 'pending' check (status in ('pending','open','completed','archived')), 
  seasonal_event_id text,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_quests_owner_status on public.quests(owner_id, status, created_at desc);

create table if not exists public.island_unlocks (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_type text not null check (item_type in ('island','outfit','accessory','prop_3d')),
  item_id text not null,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, item_type, item_id)
);

create table if not exists public.seasonal_event_claims (
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id text not null,
  milestone_id text not null,
  claimed_at timestamptz not null default now(),
  primary key (user_id, event_id, milestone_id)
);

alter table public.player_progress enable row level security;
alter table public.quests enable row level security;
alter table public.island_unlocks enable row level security;
alter table public.seasonal_event_claims enable row level security;

create policy "progress_self_all" on public.player_progress for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "quests_owner_read_update_delete" on public.quests for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "quests_friend_insert" on public.quests for insert with check (auth.uid() = creator_id);
create policy "unlocks_self_all" on public.island_unlocks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "seasonal_claims_self_all" on public.seasonal_event_claims for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.player_progress, public.quests, public.island_unlocks, public.seasonal_event_claims to authenticated;
