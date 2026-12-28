-- Etappe 10: mehr Bots zwischen 800 und 1400. Die Nummer eines Bots bleibt fuer immer gleich, neue Bots kommen hinten dazu (gleiche Liste wie in site/bots.js).
create function public.bot_elo(p_level int) returns numeric language sql immutable set search_path = '' as $$
  select (array[400,600,800,1000,1400,1700,2000, 850,900,950,1050,1100,1150,1200,1250,1300,1350])[p_level]::numeric
$$;
revoke execute on function public.bot_elo(int) from public, anon, authenticated;

alter table public.bot_games drop constraint bot_games_level_check, add constraint bot_games_level_check check (level between 1 and 17);
alter table public.bot_live drop constraint bot_live_level_check, add constraint bot_live_level_check check (level between 1 and 17);
alter table public.bot_watch drop constraint bot_watch_level_check, add constraint bot_watch_level_check check (level between 1 and 17);

create or replace function public.start_rated_bot(p_level int, p_color text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform 1 from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'Bitte neu anmelden.'; end if;
  if p_level is null or public.bot_elo(p_level) is null or p_color is null or p_color not in ('w','b','r') then raise exception 'Diese Partie gibt es nicht.'; end if;
  if exists (select 1 from public.bot_live where user_id = auth.uid()) then raise exception 'Beende zuerst deine offene gewertete Bot-Partie.'; end if;
  insert into public.bot_live (user_id, level, color)
  values (auth.uid(), p_level, case p_color when 'r' then (case when random() < 0.5 then 'w' else 'b' end) else p_color end) returning id into v_id;
  return v_id;
end $$;

create or replace function public.finish_bot(p_id uuid, p_score numeric) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.bot_live; me public.profiles; e numeric; d int;
begin
  delete from public.bot_live where id = p_id returning * into l;
  select * into me from public.profiles where id = l.user_id for update;
  e := 1 / (1 + power(10::numeric, (public.bot_elo(l.level) - me.elo) / 400.0));
  d := greatest(round((case when me.rated_games < 10 then 40 else 20 end) * (p_score - e))::int, 100 - me.elo);
  update public.profiles set elo = elo + d, rated_games = rated_games + 1 where id = me.id;
  insert into public.bot_games (id, user_id, level, color, moves, score, rated, delta)
  values (gen_random_uuid(), me.id, l.level, l.color, l.moves, p_score, true, d);
  return jsonb_build_object('error', null, 'over', true, 'delta', d, 'elo', me.elo + d);
end $$;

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
    select round(avg(public.bot_elo(level) + (score - 0.5) * 400)) into v_start
      from public.bot_games where user_id = me.id and placement;
    update public.profiles set placed = true, elo = greatest(100, elo - 800 + v_start) where id = me.id returning * into me;
  end if;
  delete from public.bot_games where user_id = me.id and not placement and not rated and id not in
    (select id from public.bot_games where user_id = me.id and not placement and not rated order by created_at desc limit 200);
  return jsonb_build_object('placed', me.placed, 'elo', me.elo, 'next', public.placement_level(me.id));
end $$;
