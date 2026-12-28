-- Pam Schach, Etappe 7: Gewertete Partien gegen Bots. Nach etappe-6.sql ausfuehren, danach die Edge Function "move" neu veroeffentlichen.
-- Die laufende Partie liegt hier, die Edge Function prueft jeden Zug und das Ergebnis. Die Zuege des Bots rechnet
-- weiter der Browser. Ein geaenderter Browser koennte den Bot also absichtlich schlecht spielen lassen.
alter table public.bot_games add column rated boolean not null default false, add column delta int;

create table public.bot_live (  -- hoechstens eine offene gewertete Bot-Partie pro Spieler
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  level int not null check (level between 1 and 7),
  color text not null check (color in ('w','b')),
  moves text[] not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.bot_live enable row level security;
revoke all on public.bot_live from anon, authenticated;
grant select on public.bot_live to service_role;

create function public.start_rated_bot(p_level int, p_color text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform 1 from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'Bitte neu anmelden.'; end if;
  if p_level is null or p_level not between 1 and 7 or p_color is null or p_color not in ('w','b','r') then raise exception 'Diese Partie gibt es nicht.'; end if;
  if exists (select 1 from public.bot_live where user_id = auth.uid()) then raise exception 'Beende zuerst deine offene gewertete Bot-Partie.'; end if;
  insert into public.bot_live (user_id, level, color)
  values (auth.uid(), p_level, case p_color when 'r' then (case when random() < 0.5 then 'w' else 'b' end) else p_color end) returning id into v_id;
  return v_id;
end $$;

-- Intern: Partie abschliessen und Elo anpassen, gleiche Rechnung wie in finish_game. Der Aufrufer hat das Profil gesperrt.
create function public.finish_bot(p_id uuid, p_score numeric) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.bot_live; me public.profiles; e numeric; d int;
begin
  delete from public.bot_live where id = p_id returning * into l;
  select * into me from public.profiles where id = l.user_id for update;
  e := 1 / (1 + power(10::numeric, ((array[400,600,800,1000,1400,1700,2000])[l.level] - me.elo) / 400.0));
  d := greatest(round((case when me.rated_games < 10 then 40 else 20 end) * (p_score - e))::int, 100 - me.elo);
  update public.profiles set elo = elo + d, rated_games = rated_games + 1 where id = me.id;
  insert into public.bot_games (id, user_id, level, color, moves, score, rated, delta)
  values (gen_random_uuid(), me.id, l.level, l.color, l.moves, p_score, true, d);
  return jsonb_build_object('error', null, 'over', true, 'delta', d, 'elo', me.elo + d);
end $$;

-- Nur die Edge Function "move" ruft das auf, nachdem sie den Zug geprueft hat. p_score null = Partie geht weiter.
create function public.apply_bot_move(p_id uuid, p_user uuid, p_ply int, p_san text, p_score numeric) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.bot_live;
begin
  perform 1 from public.profiles where id = p_user for update;
  select * into l from public.bot_live where id = p_id and user_id = p_user for update;
  if not found then return jsonb_build_object('error', 'Die Partie ist schon beendet.'); end if;
  if cardinality(l.moves) <> p_ply then return jsonb_build_object('error', 'Die Stellung hat sich geändert.'); end if;
  update public.bot_live set moves = moves || p_san where id = p_id;
  if p_score is not null then return public.finish_bot(p_id, p_score); end if;
  return jsonb_build_object('error', null);
end $$;

create function public.resign_bot(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.bot_live;
begin
  perform 1 from public.profiles where id = auth.uid() for update;
  select * into l from public.bot_live where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'Die Partie ist schon beendet.'; end if;
  if cardinality(l.moves) < 2 then delete from public.bot_live where id = p_id; return jsonb_build_object('aborted', true); end if;
  return public.finish_bot(p_id, 0);
end $$;

create or replace function public.bot_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('placed', p.placed, 'elo', p.elo, 'rated_games', p.rated_games, 'next', public.placement_level(p.id),
    'live', (select jsonb_build_object('id', l.id, 'level', l.level, 'color', l.color, 'moves', l.moves, 'rated', true) from public.bot_live l where l.user_id = p.id),
    'games', coalesce((select jsonb_agg(x order by x.created_at desc) from (
      select id, level, color, moves, score, placement, rated, delta, created_at from public.bot_games
      where user_id = p.id order by created_at desc limit 20) x), '[]'))
  from public.profiles p where p.id = auth.uid()
$$;

-- Wie bisher, nur bleiben gewertete Partien beim Aufraeumen erhalten
create or replace function public.save_bot_game(p_id uuid, p_level int, p_color text, p_moves text[], p_score numeric, p_placement boolean)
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
    select round(avg((array[400,600,800,1000,1400,1700,2000])[level] + (score - 0.5) * 400)) into v_start
      from public.bot_games where user_id = me.id and placement;
    update public.profiles set placed = true, elo = greatest(100, elo - 800 + v_start) where id = me.id returning * into me;
  end if;
  delete from public.bot_games where user_id = me.id and not placement and not rated and id not in
    (select id from public.bot_games where user_id = me.id and not placement and not rated order by created_at desc limit 200);
  return jsonb_build_object('placed', me.placed, 'elo', me.elo, 'next', public.placement_level(me.id));
end $$;

-- Siege, Remis und Niederlagen zaehlen gewertete Bot-Partien mit
create or replace function public.leaderboard() returns table (username text, elo int, rated_games int, wins bigint, draws bigint, losses bigint, me boolean)
language sql stable security definer set search_path = '' as $$
  select p.username, p.elo, p.rated_games, count(*) filter (where s.score = 1), count(*) filter (where s.score = 0.5),
    count(*) filter (where s.score = 0), p.id = auth.uid()
  from public.profiles p left join lateral (
    select case when g.result = '1/2-1/2' then 0.5 when (g.result = '1-0') = (g.white = p.id) then 1 else 0 end as score
      from public.games g where p.id in (g.white, g.black) and g.rated and g.status = 'finished' and g.result <> '*'
    union all select b.score from public.bot_games b where b.user_id = p.id and b.rated) s on true
  where auth.uid() is not null
  group by p.id order by (p.rated_games > 0) desc, p.elo desc, p.username limit 200
$$;

revoke execute on function public.start_rated_bot(int, text), public.finish_bot(uuid, numeric),
  public.apply_bot_move(uuid, uuid, int, text, numeric), public.resign_bot(uuid) from public, anon, authenticated;
grant execute on function public.start_rated_bot(int, text), public.resign_bot(uuid) to authenticated;
grant execute on function public.apply_bot_move(uuid, uuid, int, text, numeric) to service_role;
