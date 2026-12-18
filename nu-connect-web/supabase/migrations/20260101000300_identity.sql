-- RPC-only boundary. No browser role may access the underlying records directly.
create schema campus;
revoke all on schema campus from public, anon, authenticated;

create function campus.eligible(person uuid) returns boolean language sql stable set search_path='' as $$
  select exists(select 1 from auth.users u where u.id=person and u.email_confirmed_at is not null
    and lower(u.email) ~ '^[^@[:space:]]+@nu[.]ac[.]th$' and u.deleted_at is null
    and (u.banned_until is null or u.banned_until <= now()))
$$;
create function campus.member() returns uuid language plpgsql stable set search_path='' as $$
begin
  if not campus.eligible(auth.uid()) then raise exception 'verified NU membership required'; end if;
  return auth.uid();
end $$;

create table campus.profiles (
  id uuid primary key references auth.users on delete cascade,
  nickname text not null check(length(trim(nickname)) between 1 and 32),
  goal text not null check(goal in ('study','uno','chess','cafe')),
  style text not null check(style in ('any','pair','small','group')),
  visible boolean not null default false,
  expires_at timestamptz not null default now()
);
create table campus.tags(id text primary key);
insert into campus.tags values ('uno'),('chess'),('code'),('books'),('coffee'),('photo'),('music'),('sport'),
  ('early'),('late'),('cafe'),('exercise');
create table campus.profile_tags (
  person uuid references campus.profiles on delete cascade,
  tag text references campus.tags, primary key(person,tag)
);
create table campus.blocks (
  owner_id uuid references auth.users on delete cascade,
  target uuid references auth.users on delete cascade,
  primary key(owner_id,target), check(owner_id<>target)
);
create table campus.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid references auth.users on delete set null,
  target uuid references auth.users on delete set null,
  reason text not null check(length(trim(reason)) between 1 and 300),
  created_at timestamptz default now(), check(reporter<>target)
);
alter table campus.profiles enable row level security;
alter table campus.tags enable row level security;
alter table campus.profile_tags enable row level security;
alter table campus.blocks enable row level security;
alter table campus.reports enable row level security;

create function campus.blocked(a uuid,b uuid) returns boolean language sql stable set search_path='' as $$
  select exists(select 1 from campus.blocks where (owner_id,target) in ((a,b),(b,a)))
$$;

create function public.nu_publish(p_name text,p_goal text,p_style text,p_tags text[]) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid := campus.member();
begin
  if coalesce(cardinality(p_tags),0) not between 1 and 12 then raise exception 'invalid tags'; end if;
  insert into campus.profiles(id,nickname,goal,style) values(me,trim(p_name),p_goal,p_style)
    on conflict(id) do update set nickname=excluded.nickname,goal=excluded.goal,style=excluded.style;
  delete from campus.profile_tags where person=me;
  insert into campus.profile_tags select distinct me, tag from unnest(p_tags) as t(tag);
end $$;

create function public.nu_remove() returns void language plpgsql security definer set search_path='' as $$
begin
  delete from campus.profiles where id=auth.uid();
  delete from campus.blocks where owner_id=auth.uid();
end $$;

create function public.nu_block(p_target uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  insert into campus.blocks values(campus.member(),p_target) on conflict do nothing;
end $$;
create function public.nu_report(p_target uuid,p_reason text) returns void language plpgsql security definer set search_path='' as $$
begin
  insert into campus.reports(reporter,target,reason) values(campus.member(),p_target,p_reason);
end $$;
revoke all on function public.nu_publish(text,text,text,text[]), public.nu_remove(), public.nu_block(uuid), public.nu_report(uuid,text) from public,anon;
grant execute on function public.nu_publish(text,text,text,text[]), public.nu_remove(), public.nu_block(uuid), public.nu_report(uuid,text) to authenticated;
