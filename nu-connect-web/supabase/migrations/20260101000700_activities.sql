create table campus.activities (
  id uuid primary key default gen_random_uuid(),
  host uuid not null references campus.profiles on delete cascade,
  kind text not null check(kind in ('study','cafe','uno','chess')),
  starts_at timestamptz not null,
  seats int not null check(seats between 2 and 8),
  zone text references campus.approved_zones on delete set null
);
create index by_activity_start on campus.activities(starts_at);
create table campus.guests (
  activity uuid references campus.activities on delete cascade,
  person uuid references campus.profiles on delete cascade,
  primary key(activity,person)
);
alter table campus.activities enable row level security;
alter table campus.guests enable row level security;

create function public.nu_post_activity(p_kind text,p_delay int,p_seats int,p_zone text) returns uuid
language plpgsql security definer set search_path='' as $$
declare me uuid := campus.member(); result uuid;
begin
  perform id from campus.profiles where id=me for update;
  if not campus.online(me) or p_delay not in (0,15,30) then raise exception 'unavailable'; end if;
  delete from campus.activities where starts_at<=now()-interval '30 minutes';
  if (select count(*) from campus.activities where host=me)>=3 then raise exception 'limit'; end if;
  insert into campus.activities(host,kind,starts_at,seats,zone)
    values(me,p_kind,now()+make_interval(mins=>p_delay),p_seats,p_zone) returning id into result;
  return result;
end $$;

create function public.nu_activity_reply(p_id uuid,p_action text) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid := campus.member(); event campus.activities;
begin
  -- Serialize admission at the activity row before checking the last seat.
  select * into event from campus.activities where id=p_id for update;
  if not found then raise exception 'unavailable'; end if;
  if p_action='cancel' and event.host=me then
    delete from campus.activities where id=p_id;
  elsif p_action='leave' then
    delete from campus.guests where activity=p_id and person=me;
  elsif p_action='join' and event.starts_at>clock_timestamp()-interval '30 minutes'
    and campus.online(me) and campus.online(event.host) and campus.paired(me,event.host)
    and not exists(select 1 from campus.guests where activity=p_id and campus.blocked(me,person)) then
    if exists(select 1 from campus.guests where activity=p_id and person=me) then return; end if;
    if (select count(*) from campus.guests where activity=p_id)>=event.seats-1 then raise exception 'full'; end if;
    insert into campus.guests values(p_id,me);
  else raise exception 'unavailable'; end if;
end $$;

create function public.nu_activities()
returns table(id uuid,host uuid,nickname text,kind text,starts bigint,ends bigint,zone text,seats int,occupied int,status text)
language plpgsql stable security definer set search_path='' as $$
declare me uuid := campus.member();
begin
  return query select a.id,a.host,p.nickname,a.kind,
    floor(extract(epoch from a.starts_at)*1000)::bigint,
    floor(extract(epoch from a.starts_at+interval '30 minutes')*1000)::bigint,
    a.zone,a.seats,(1+count(g.person))::int,
    case when me=a.host then 'host' when bool_or(g.person=me) then 'joined' else 'invited' end
    from campus.activities a join campus.profiles p on p.id=a.host
    left join campus.guests g on g.activity=a.id
    where a.starts_at>now()-interval '30 minutes'
      and (me=a.host or (campus.online(me) and campus.online(a.host) and campus.paired(me,a.host)))
    group by a.id,p.nickname
    having me=a.host or not coalesce(bool_or(campus.blocked(me,g.person)),false)
    order by a.starts_at,a.id limit 50;
end $$;

revoke all on function public.nu_post_activity(text,int,int,text),public.nu_activity_reply(uuid,text),public.nu_activities() from public,anon;
grant execute on function public.nu_post_activity(text,int,int,text),public.nu_activity_reply(uuid,text),public.nu_activities() to authenticated;
