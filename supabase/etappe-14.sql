-- Etappe 14: Wer aufgibt, bevor er selbst zwei Zuege gemacht hat, bricht die Partie nur ab. Sie taucht nirgends auf. Nach etappe-13.sql ausfuehren.
create function public.early(p_plies int, p_color text) returns boolean language sql immutable set search_path = '' as $$ select (p_plies + (p_color = 'w')::int) / 2 < 2 $$;
revoke execute on function public.early(int, text) from public, anon, authenticated;
create or replace function public.game_action(p_game uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games; me text;
begin
  select * into g from public.games where id = p_game for update;
  me := case auth.uid() when g.white then 'w' when g.black then 'b' end;
  if me is null then raise exception 'Das ist nicht deine Partie.'; end if;
  if g.status <> 'active' or public.flag_if_out(p_game) then return; end if;
  case p_action
    when 'resign' then
      if public.early(cardinality(g.moves), me) then perform public.finish_game(p_game, '*', 'aborted');
      else perform public.finish_game(p_game, case me when 'w' then '0-1' else '1-0' end, 'resign'); end if;
    when 'offer_draw' then
      if g.draw_offer is not null and g.draw_offer <> me then perform public.finish_game(p_game, '1/2-1/2', 'agreed');
      else update public.games set draw_offer = me where id = p_game; end if;
    when 'accept_draw' then
      if g.draw_offer is not null and g.draw_offer <> me then perform public.finish_game(p_game, '1/2-1/2', 'agreed'); end if;
    when 'decline_draw' then
      if g.draw_offer <> me then update public.games set draw_offer = null where id = p_game; end if;
    when 'check_time' then null;
    else raise exception 'Unbekannte Aktion.';
  end case;
end $$;
create or replace function public.resign_bot(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.bot_live;
begin
  perform 1 from public.profiles where id = auth.uid() for update;
  select * into l from public.bot_live where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'Die Partie ist schon beendet.'; end if;
  if public.early(cardinality(l.moves), l.color) then
    delete from public.bot_live where id = p_id; delete from public.bot_watch where id = p_id; return jsonb_build_object('aborted', true); end if;
  return public.finish_bot(p_id, 0);
end $$;
create or replace function public.save_bot_game(p_id uuid, p_level int, p_color text, p_moves text[], p_score numeric, p_placement boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles; v_start int;
begin
  select * into me from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'Bitte neu anmelden.'; end if;
  if length(array_to_string(p_moves, ' ')) > 9000 then raise exception 'Diese Partie ist zu lang.'; end if;
  if p_score = 0 and public.early(cardinality(p_moves), p_color) then -- nicht speichern und auch Zuschauern nicht mehr zeigen
    delete from public.bot_watch where id = p_id and user_id = me.id;
    return jsonb_build_object('placed', me.placed, 'elo', me.elo, 'next', public.placement_level(me.id), 'aborted', true); end if;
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
create or replace function public.team_quit(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare t public.team_games; n int;
begin
  select * into t from public.team_games where id = p_id and auth.uid() in (a, b) for update;
  if not found or t.score is not null then return; end if;
  select (cardinality(t.moves) + (t.color = 'w')::int) / 2 into n; -- Zuege des Teams, abwechselnd von a und b
  if (n + (t.a = auth.uid())::int) / 2 < 2 then delete from public.team_games where id = p_id; else update public.team_games set score = 0, reason = 'resign', moved_at = now() where id = p_id; end if;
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
        where auth.uid() in (g.white, g.black) and (g.status = 'active' or g.result <> '*') order by (g.status = 'active') desc, g.created_at desc limit 50) x), '[]'),
    'challenges', coalesce((select jsonb_agg(x order by x.created_at desc) from (
        select c.id, c.rated, c.color, c.base_ms, c.inc_ms, c.created_at, c.from_user = auth.uid() as mine, c.rematch_of is not null as rematch,
          f.username as from_name, t.username as to_name
        from public.challenges c join public.profiles f on f.id = c.from_user left join public.profiles t on t.id = c.to_user
        where c.status = 'open' and c.created_at > now() - interval '24 hours' and auth.uid() in (c.from_user, c.to_user)) x), '[]'),
    'invites', coalesce((select jsonb_agg(code order by created_at) from public.invite_codes
        where created_by = auth.uid() and used_at is null), '[]'))
$$;
-- Bisherige Uebungspartien, auf die das zutrifft. Ein Matt gegen sich ist so frueh nicht moeglich, es sind also immer Aufgaben.
with weg as (delete from public.bot_games where score = 0 and not rated and not placement and public.early(cardinality(moves), color) returning id, user_id)
delete from public.reviews r using weg where r.game = weg.id and r.user_id = weg.user_id;
