-- Pam Schach, Etappe 5: Freundesliste. Nach etappe-4.sql ausfuehren.
create table public.friends (
  from_user uuid not null references public.profiles(id) on delete cascade,
  to_user uuid not null references public.profiles(id) on delete cascade,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (from_user, to_user), check (from_user <> to_user)
);
create unique index friends_pair on public.friends (least(from_user, to_user), greatest(from_user, to_user));
create index friends_to on public.friends (to_user);
alter table public.friends enable row level security;
revoke all on public.friends from anon, authenticated;
grant select on public.friends to authenticated;          -- nur fuer Live-Benachrichtigungen
create policy "eigene Freundschaften" on public.friends for select to authenticated
  using ((select auth.uid()) in (from_user, to_user));

-- Freunde und offene Anfragen, zuletzt gespielte zuerst
create function public.friend_list() returns table (username text, elo int, state text)
language sql stable security definer set search_path = '' as $$
  select p.username, p.elo, case when f.accepted then 'friend' when f.from_user = auth.uid() then 'sent' else 'asks' end
  from public.friends f
  join public.profiles p on p.id = case when f.from_user = auth.uid() then f.to_user else f.from_user end
  left join lateral (select max(g.created_at) as at from public.games g
    where (g.white = auth.uid() and g.black = p.id) or (g.black = auth.uid() and g.white = p.id)) l on true
  where auth.uid() in (f.from_user, f.to_user)
  order by l.at desc nulls last, lower(p.username);
$$;

-- Anfrage schicken. Hat der andere schon gefragt, ist das die Zusage.
create function public.friend_add(p_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_to uuid; v_done boolean;
begin
  if not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'Bitte neu anmelden.'; end if;
  select id into v_to from public.profiles where lower(username) = lower(trim(p_name));
  if v_to is null then raise exception 'Diesen Spieler gibt es nicht.'; end if;
  if v_to = auth.uid() then raise exception 'Das bist du selbst.'; end if;
  perform pg_advisory_xact_lock(hashtext(least(v_to, auth.uid())::text || greatest(v_to, auth.uid())::text));
  update public.friends set accepted = true where from_user = v_to and to_user = auth.uid() and not accepted;
  if found then return 'friend'; end if;
  select accepted into v_done from public.friends
    where (from_user, to_user) in ((auth.uid(), v_to), (v_to, auth.uid()));
  if v_done then raise exception 'Ihr seid schon befreundet.'; end if;
  if v_done is not null then raise exception 'Deine Anfrage ist schon unterwegs.'; end if;
  if (select count(*) from public.friends where from_user = auth.uid() and not accepted) >= 20
    then raise exception 'Du hast schon 20 offene Anfragen.'; end if;
  insert into public.friends (from_user, to_user) values (auth.uid(), v_to);
  return 'sent';
end $$;

-- Ablehnen, zurueckziehen oder Freundschaft beenden
create function public.friend_remove(p_name text) returns void
language sql security definer set search_path = '' as $$
  delete from public.friends f using public.profiles p
  where lower(p.username) = lower(trim(p_name))
    and ((f.from_user = auth.uid() and f.to_user = p.id) or (f.to_user = auth.uid() and f.from_user = p.id));
$$;

revoke execute on function public.friend_list(), public.friend_add(text), public.friend_remove(text) from public, anon, authenticated;
grant execute on function public.friend_list(), public.friend_add(text), public.friend_remove(text) to authenticated;
alter publication supabase_realtime add table public.friends;
