-- Pam Schach, Etappe 2: Partien gegen Bots und Einstufung. Nach schema.sql einmal ausfuehren.
-- Bot-Partien laufen im Browser. Der Server glaubt das gemeldete Ergebnis, deshalb
-- aendern sie die Elo nie, ausser einmalig durch die zwei Einstufungspartien. Gewertete Bot-Partien: etappe-7.sql.

alter table public.profiles add column placed boolean not null default false;

create table public.bot_games (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  level int not null check (level between 1 and 7),
  color text not null check (color in ('w','b')),
  moves text[] not null check (cardinality(moves) between 1 and 1000),
  score numeric not null check (score in (0, 0.5, 1)),   -- aus Sicht des Menschen
  placement boolean not null default false,
  created_at timestamptz not null default now()
);
create index bot_games_user on public.bot_games (user_id, created_at desc);
alter table public.bot_games enable row level security;
revoke all on public.bot_games from anon, authenticated;

-- Stufe der naechsten Einstufungspartie: erst mittel, dann je nach Ergebnis.
create function public.placement_level(p_user uuid) returns int
language sql stable security definer set search_path = '' as $$
  select case when p.placed then null else coalesce((select case b.score when 1 then 5 when 0.5 then 4 else 2 end
    from public.bot_games b where b.user_id = p_user and b.placement order by b.created_at limit 1), 3) end
  from public.profiles p where p.id = p_user
$$;

create function public.save_bot_game(p_id uuid, p_level int, p_color text, p_moves text[], p_score numeric, p_placement boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles; v_start int;
begin
  select * into me from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'Bitte neu anmelden.'; end if;
  if length(array_to_string(p_moves, ' ')) > 9000 then raise exception 'Diese Partie ist zu lang.'; end if;
  if exists (select 1 from public.bot_games where id = p_id) then
    return jsonb_build_object('placed', me.placed, 'elo', me.elo, 'next', public.placement_level(me.id)); end if;
  if p_placement and p_level is distinct from public.placement_level(me.id)
    then raise exception 'Diese Einstufungspartie passt nicht mehr.'; end if;
  insert into public.bot_games (id, user_id, level, color, moves, score, placement)
  values (p_id, me.id, p_level, p_color, p_moves, p_score, coalesce(p_placement, false));
  if p_placement and (select count(*) from public.bot_games where user_id = me.id and placement) = 2 then
    -- Mittel aus (Bot-Staerke, +200 bei Sieg, -200 bei Niederlage). Schon gewonnene oder verlorene Elo bleibt erhalten.
    select round(avg((array[400,600,800,1000,1400,1700,2000])[level] + (score - 0.5) * 400)) into v_start
      from public.bot_games where user_id = me.id and placement;
    update public.profiles set placed = true, elo = greatest(100, elo - 800 + v_start) where id = me.id returning * into me;
  end if;
  delete from public.bot_games where user_id = me.id and not placement and id not in
    (select id from public.bot_games where user_id = me.id order by created_at desc limit 200);
  return jsonb_build_object('placed', me.placed, 'elo', me.elo, 'next', public.placement_level(me.id));
end $$;

create function public.bot_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('placed', p.placed, 'elo', p.elo, 'next', public.placement_level(p.id),
    'games', coalesce((select jsonb_agg(x order by x.created_at desc) from (
      select id, level, color, moves, score, placement, created_at from public.bot_games
      where user_id = p.id order by created_at desc limit 20) x), '[]'))
  from public.profiles p where p.id = auth.uid()
$$;

revoke execute on function public.placement_level(uuid), public.bot_status(),
  public.save_bot_game(uuid, int, text, text[], numeric, boolean) from public, anon, authenticated;
grant execute on function public.bot_status(), public.save_bot_game(uuid, int, text, text[], numeric, boolean) to authenticated;
