create table campus.invites (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null references campus.profiles on delete cascade,
  recipient uuid not null references campus.profiles on delete cascade,
  status text not null default 'pending' check(status in ('pending','accepted','declined','cancelled','expired')),
  created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '10 minutes',
  check(sender<>recipient)
);
create unique index one_active_pair on campus.invites(least(sender,recipient),greatest(sender,recipient))
  where status in ('pending','accepted');
create index sent_recent on campus.invites(sender,created_at);
create index received on campus.invites(recipient);
create table campus.messages (
  id bigint generated always as identity primary key,
  invitation uuid not null references campus.invites on delete cascade,
  author uuid not null references campus.profiles on delete cascade,
  body text not null check(length(trim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index recent_messages on campus.messages(invitation,id);
alter table campus.invites enable row level security;
alter table campus.messages enable row level security;

create function campus.paired(a uuid,b uuid) returns boolean language sql stable set search_path='' as $$
  select campus.eligible(a) and campus.eligible(b) and not campus.blocked(a,b)
    and exists(select 1 from campus.invites where status='accepted' and (sender,recipient) in ((a,b),(b,a)))
$$;

create function public.nu_invite(p_peer uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare me uuid := campus.member(); req uuid;
begin
  -- Lock in a fixed order for simultaneous and reciprocal invitations.
  perform id from campus.profiles where id in (me,p_peer) order by id for update;
  if me=p_peer or not campus.online(me) or not campus.online(p_peer) or campus.blocked(me,p_peer)
    then raise exception 'unavailable'; end if;
  update campus.invites set status='expired' where status='pending' and expires_at<=now()
    and (sender,recipient) in ((me,p_peer),(p_peer,me));
  select id into req from campus.invites where status in ('pending','accepted')
    and (sender,recipient) in ((me,p_peer),(p_peer,me));
  if found then return req; end if;
  if (select count(*) from campus.invites where sender=me and created_at>now()-interval '1 minute')>=5
    then raise exception 'rate limit'; end if;
  insert into campus.invites(sender,recipient) values(me,p_peer) returning id into req;
  return req;
end $$;

create function public.nu_reply(p_id uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := campus.member();
begin
  update campus.invites set status=p_status
    where id=p_id and status='pending' and expires_at>now()
      and ((sender=me and p_status='cancelled') or (recipient=me and p_status in ('accepted','declined')))
      and not campus.blocked(sender,recipient) and campus.eligible(sender) and campus.eligible(recipient);
  if not found then raise exception 'unavailable'; end if;
end $$;

create function public.nu_inbox() returns table(id uuid,peer uuid,nickname text,status text,incoming boolean)
language plpgsql stable security definer set search_path='' as $$
declare me uuid := campus.member();
begin
  return query select i.id,p.id,p.nickname,i.status,i.recipient=me from campus.invites i
    join campus.profiles p on p.id=case when i.sender=me then i.recipient else i.sender end
    where me in (i.sender,i.recipient) and (i.status='accepted' or (i.status='pending' and i.expires_at>now()))
      and not campus.blocked(me,p.id) and campus.eligible(p.id)
    order by i.created_at desc;
end $$;

create function campus.chat_member(req uuid) returns uuid language plpgsql stable set search_path='' as $$
declare me uuid := campus.member();
begin
  if not exists(select 1 from campus.invites where id=req and me in (sender,recipient) and status='accepted'
    and campus.paired(sender,recipient)) then raise exception 'unavailable'; end if;
  return me;
end $$;
create function public.nu_send(p_id uuid,p_body text) returns void language plpgsql security definer set search_path='' as $$
begin
  insert into campus.messages(invitation,author,body) values(p_id,campus.chat_member(p_id),trim(p_body));
end $$;
create function public.nu_messages(p_id uuid) returns table(id bigint,mine boolean,body text)
language plpgsql stable security definer set search_path='' as $$
declare me uuid := campus.chat_member(p_id);
begin
  return query select m.id,m.author=me,m.body from campus.messages m where m.invitation=p_id order by m.id desc limit 50;
end $$;
revoke all on function public.nu_invite(uuid), public.nu_reply(uuid,text), public.nu_inbox(), public.nu_send(uuid,text), public.nu_messages(uuid) from public,anon;
grant execute on function public.nu_invite(uuid), public.nu_reply(uuid,text), public.nu_inbox(), public.nu_send(uuid,text), public.nu_messages(uuid) to authenticated;
