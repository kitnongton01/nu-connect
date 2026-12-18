create function campus.online(person uuid) returns boolean language sql stable set search_path='' as $$
  select exists(select 1 from campus.profiles where id=person and visible and expires_at>now() and campus.eligible(id))
$$;
create function public.nu_presence(p_visible boolean) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := campus.member();
begin
  update campus.profiles set visible=p_visible, expires_at=case when p_visible then now()+interval '50 seconds' else now() end
    where id=me;
  if p_visible and not found then raise exception 'profile required'; end if;
end $$;

create function public.nu_discover(p_offset integer default 0)
returns table(id uuid,nickname text,goal text,shared text[],same_style boolean)
language plpgsql stable security definer set search_path='' as $$
declare me uuid := campus.member();
begin
  if not campus.online(me) then return; end if;
  return query
    select p.id,p.nickname,p.goal,m.matches,p.style=u.style and p.style<>'any'
    from campus.profiles p join campus.profiles u on u.id=me
    cross join lateral (
      select array_agg(t.tag order by t.tag) matches from campus.profile_tags t
      join campus.profile_tags mine on mine.person=me and mine.tag=t.tag where t.person=p.id
    ) m
    where p.id<>me and campus.online(p.id) and not campus.blocked(me,p.id)
      and (p.goal=u.goal or cardinality(m.matches)>0)
    order by (p.goal=u.goal) desc, coalesce(cardinality(m.matches),0) desc,5 desc,p.id
    limit 20 offset greatest(0,p_offset);
end $$;
revoke all on function public.nu_presence(boolean), public.nu_discover(integer) from public,anon;
grant execute on function public.nu_presence(boolean), public.nu_discover(integer) to authenticated;

-- Renew an existing opt-in only. Other tabs may have withdrawn consent.
create function public.nu_heartbeat() returns void language plpgsql security definer set search_path='' as $$
declare me uuid := campus.member();
begin
  update campus.profiles set expires_at=now()+interval '50 seconds' where id=me and visible;
end $$;
revoke all on function public.nu_heartbeat() from public,anon;
grant execute on function public.nu_heartbeat() to authenticated;
