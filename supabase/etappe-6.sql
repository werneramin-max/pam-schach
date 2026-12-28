-- Pam Schach, Etappe 6: Raenge. Nach etappe-5.sql ausfuehren.
-- 0 Bauer: spielen. 1 Springer: auch einladen. 2 Dame: auch Raenge unter dem eigenen verteilen. 3 Koenig: der Betreiber.
alter table public.profiles add column rank int not null default 0 check (rank between 0 and 3);
update public.profiles set rank = 3 where id = (select id from public.profiles order by created_at limit 1);
create unique index one_king on public.profiles (rank) where rank = 3;

-- Das allererste Konto wird Koenig
create function public.first_is_king() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles) then new.rank := 3; end if;
  return new;
end $$;
create trigger pam_first_king before insert on public.profiles for each row execute function public.first_is_king();

create or replace function public.create_invite() returns text
language plpgsql security definer set search_path = '' as $$
declare v_code text := public.new_code();
begin
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'Bitte neu anmelden.'; end if;
  if (select rank from public.profiles where id = auth.uid()) < 1 then raise exception 'Neue Leute einladen darfst du erst ab dem Rang Springer.'; end if;
  if (select count(*) from public.invite_codes where created_by = auth.uid() and used_at is null) >= 5
    then raise exception 'Du hast schon 5 offene Einladungscodes.'; end if;
  insert into public.invite_codes (code, created_by) values (v_code, auth.uid());
  return v_code;
end $$;

create or replace function public.home() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'me', (select jsonb_build_object('id', id, 'username', username, 'elo', elo, 'rated_games', rated_games, 'rank', rank)
           from public.profiles where id = auth.uid()),
    'games', coalesce((select jsonb_agg(x order by x.created_at desc) from (
        select g.id, g.status, g.result, g.reason, g.rated, g.base_ms, g.inc_ms, g.created_at,
          case when g.white = auth.uid() then 'w' else 'b' end as my_color,
          coalesce(o.username, 'Gelöscht') as opponent, cardinality(g.moves) as ply,
          case when g.white = auth.uid() then g.white_delta else g.black_delta end as delta
        from public.games g left join public.profiles o on o.id = case when g.white = auth.uid() then g.black else g.white end
        where auth.uid() in (g.white, g.black) order by (g.status = 'active') desc, g.created_at desc limit 50) x), '[]'),
    'challenges', coalesce((select jsonb_agg(x order by x.created_at desc) from (
        select c.id, c.rated, c.color, c.base_ms, c.inc_ms, c.created_at, c.from_user = auth.uid() as mine,
          f.username as from_name, t.username as to_name
        from public.challenges c join public.profiles f on f.id = c.from_user left join public.profiles t on t.id = c.to_user
        where c.status = 'open' and c.created_at > now() - interval '24 hours' and auth.uid() in (c.from_user, c.to_user)) x), '[]'),
    'invites', coalesce((select jsonb_agg(code order by created_at) from public.invite_codes
        where created_by = auth.uid() and used_at is null), '[]'))
$$;

-- Alle Spieler mit Rang, nur fuer Dame und Koenig
create function public.member_list() returns table (username text, elo int, rank int, joined timestamptz, invited_by text, me boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce((select p.rank from public.profiles p where p.id = auth.uid()), 0) < 2 then raise exception 'Das dürfen nur Dame und König.'; end if;
  return query select p.username, p.elo, p.rank, p.created_at,
      (select i.username from public.invite_codes c join public.profiles i on i.id = c.created_by where c.used_by = p.id limit 1), p.id = auth.uid()
    from public.profiles p order by p.rank desc, lower(p.username);
end $$;

-- Raenge vergeben: nur an Leute unter dem eigenen Rang, und nur Raenge unter dem eigenen
create function public.set_rank(p_name text, p_rank int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_mine int; v_id uuid; v_old int;
begin
  perform 1 from public.profiles where id = auth.uid() or lower(username) = lower(trim(p_name)) order by id for update;
  select rank into v_mine from public.profiles where id = auth.uid();
  if coalesce(v_mine, 0) < 2 then raise exception 'Das dürfen nur Dame und König.'; end if;
  select id, rank into v_id, v_old from public.profiles where lower(username) = lower(trim(p_name));
  if v_id is null then raise exception 'Diesen Spieler gibt es nicht.'; end if;
  if p_rank is null or p_rank < 0 or p_rank >= v_mine or v_old >= v_mine then raise exception 'Du kannst nur Ränge unter deinem eigenen verteilen.'; end if;
  perform pg_advisory_xact_lock(hashtext(v_id::text));
  update public.profiles set rank = p_rank where id = v_id;
  if p_rank < 1 then delete from public.invite_codes where created_by = v_id and used_at is null; end if;  -- offene Codes verfallen
end $$;

revoke execute on function public.first_is_king(), public.member_list(), public.set_rank(text, int) from public, anon, authenticated;
grant execute on function public.member_list(), public.set_rank(text, int) to authenticated;
