-- One short-lived three-in-a-row invitation per accepted pair.
create table campus.games (
  id uuid primary key default gen_random_uuid(),
  host uuid not null references campus.profiles on delete cascade,
  guest uuid not null references campus.profiles on delete cascade,
  joined boolean not null default false,
  cells integer[] not null default array_fill(0,array[9]),
  revision integer not null default 0,
  winner integer,
  expires_at timestamptz not null default now()+interval '5 minutes',
  check(host<>guest)
);
alter table campus.games enable row level security;
create unique index one_game on campus.games(least(host,guest),greatest(host,guest));

create function public.nu_host(p_peer uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare me uuid := campus.member(); room uuid;
begin
  if not campus.paired(me,p_peer) then raise exception 'unavailable'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(me,p_peer)::text||greatest(me,p_peer)::text,0));
  delete from campus.games where (host,guest) in ((me,p_peer),(p_peer,me))
    and (expires_at<=now() or winner is not null);
  select id into room from campus.games where (host,guest) in ((me,p_peer),(p_peer,me));
  if room is null then
    insert into campus.games(host,guest) values(me,p_peer) returning id into room;
  end if;
  return room;
end $$;

create function public.nu_rooms()
returns table(id uuid, nickname text, hosting boolean, joined boolean, cells integer[], revision integer, winner integer)
language sql stable security definer set search_path='' as $$
  select g.id,p.nickname,g.host=auth.uid(),g.joined,g.cells,g.revision,g.winner
  from campus.games g join campus.profiles p on p.id=case when g.host=auth.uid() then g.guest else g.host end
  where auth.uid() in (g.host,g.guest) and g.expires_at>now() and campus.paired(g.host,g.guest)
  order by g.id
$$;

create function public.nu_join(p_room uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  update campus.games set joined=true,expires_at=now()+interval '10 minutes'
  where id=p_room and guest=campus.member() and not joined and expires_at>now() and campus.paired(host,guest);
  if not found then raise exception 'unavailable'; end if;
end $$;

create function public.nu_move(p_room uuid,p_revision integer,p_cell integer) returns void
language plpgsql security definer set search_path='' as $$
declare g campus.games; mark integer; line integer[];
begin
  select * into g from campus.games where id=p_room and auth.uid() in (host,guest) for update;
  if not found or not g.joined or g.expires_at<=now() or not campus.paired(g.host,g.guest)
    or g.winner is not null or g.revision is distinct from p_revision
    or g.cells[p_cell+1] is distinct from 0 then raise exception 'invalid move'; end if;
  mark := 1 + mod(g.revision,2);
  if campus.member()<> (case when mark=1 then g.host else g.guest end) then raise exception 'wrong turn'; end if;
  g.cells[p_cell+1] := mark;
  foreach line slice 1 in array array[[1,2,3],[4,5,6],[7,8,9],[1,4,7],[2,5,8],[3,6,9],[1,5,9],[3,5,7]] loop
    if g.cells[line[1]]=mark and g.cells[line[2]]=mark and g.cells[line[3]]=mark then g.winner:=mark; end if;
  end loop;
  if g.revision=8 and g.winner is null then g.winner:=0; end if;
  update campus.games set cells=g.cells,revision=g.revision+1,winner=g.winner,expires_at=now()+interval '10 minutes' where id=p_room;
end $$;
revoke all on function public.nu_join(uuid),public.nu_host(uuid),public.nu_move(uuid,integer,integer),public.nu_rooms() from public,anon;
grant execute on function public.nu_join(uuid),public.nu_host(uuid),public.nu_move(uuid,integer,integer),public.nu_rooms() to authenticated;
