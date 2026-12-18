-- Intentionally empty until campus privacy review. No client may add a zone.
create table campus.approved_zones(id text primary key check(id in ('library','plaza','canteen')));
create table campus.checkins(
  person uuid primary key references campus.profiles on delete cascade,
  zone text not null references campus.approved_zones on delete cascade,
  expires_at timestamptz not null
);
alter table campus.approved_zones enable row level security;
alter table campus.checkins enable row level security;

create function public.nu_checkin(p_zone text) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
  delete from campus.checkins where expires_at<=now() or person=me;
  if p_zone is null then return; end if;
  if not campus.online(campus.member()) then raise exception 'visibility required'; end if;
  insert into campus.checkins values(me,p_zone,now()+interval '30 minutes')
    on conflict(person) do update set zone=excluded.zone,expires_at=excluded.expires_at;
end $$;

create function public.nu_nearby() returns table(id uuid,nickname text)
language plpgsql stable security definer set search_path='' as $$
declare me uuid := campus.member();
begin
  return query select p.id,p.nickname from campus.checkins mine
    join campus.checkins c on c.zone=mine.zone and c.person<>me
    join campus.profiles p on p.id=c.person
    where mine.person=me and mine.expires_at>now() and c.expires_at>now()
    and campus.online(me) and campus.online(p.id) and not campus.blocked(me,p.id)
    order by p.id limit 30;
end $$;

revoke all on function public.nu_checkin(text),public.nu_nearby() from public,anon;
grant execute on function public.nu_checkin(text),public.nu_nearby() to authenticated;

-- Only the current member may recover their own active check-in after reopening.
create function public.nu_zone_state() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := campus.member(); current_check campus.checkins;
begin
  select * into current_check from campus.checkins where person=me and expires_at>now();
  return jsonb_build_object(
    'approved',array(select id from campus.approved_zones order by id),
    'zone',current_check.zone,
    'expires',floor(extract(epoch from current_check.expires_at)*1000)::bigint);
end $$;
revoke all on function public.nu_zone_state() from public,anon;
grant execute on function public.nu_zone_state() to authenticated;
