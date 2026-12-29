-- Etappe 13: Statistik und Abzeichen auch von anderen ansehen. Nach etappe-12.sql ausfuehren.
create function public.stats_of(p_user uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  with g as (select * from public.all_games(p_user))
  select jsonb_build_object('elo', p.elo, 'since', p.created_at, 'streak', public.streak(p.id),
    'curve', coalesce((select jsonb_agg(jsonb_build_object('at', x.at, 'd', x.delta, 'foe', x.foe, 'level', x.level, 'score', x.score, 'kind', x.kind) order by x.at) from (select * from g where delta is not null order by at desc limit 400) x), '[]'),
    'sums', coalesce((select jsonb_agg(s) from (select color, kind, count(*) filter (where score = 1) as w, count(*) filter (where score = 0.5) as d, count(*) filter (where score = 0) as l from g group by color, kind) s), '[]'),
    'acc', (select round(avg(acc)) from (select acc from public.reviews where user_id = p.id order by at desc limit 10) r), 'reviews', (select count(*) from public.reviews where user_id = p.id),
    'tasks', (select count(*) from public.learn_progress where user_id = p.id and box > 0 and line ~ '^[tm]-'), 'rush', (select max(score) from public.rush_runs where user_id = p.id))
  from public.profiles p where p.id = p_user
$$;
-- p_save: neue Abzeichen gutschreiben. Beim Ansehen anderer nicht, sonst verpassen sie ihre Meldung.
create function public.badges_of(u uuid, p_save boolean) returns table (id text, have int, need int, at timestamptz, fresh boolean) language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  return query with g as materialized (select x.*, x.moves[cardinality(x.moves)] as last, cardinality(x.moves) as n from public.all_games(u) x),
  v(id, have, need) as (
    select 'partie', count(*), 1 from g union all select 'partien25', count(*), 25 from g union all select 'partien100', count(*), 100 from g
    union all select 'sieg', count(*) filter (where score = 1), 1 from g union all select 'siege25', count(*) filter (where score = 1), 25 from g
    union all select 'freund', count(*) filter (where score = 1 and kind = 'friend'), 1 from g
    union all select 'bot1000', count(*) filter (where score = 1 and kind = 'bot' and public.bot_elo(level) >= 1000), 1 from g
    union all select 'bot1400', count(*) filter (where score = 1 and kind = 'bot' and public.bot_elo(level) >= 1400), 1 from g
    union all select 'matt-' || p.k, count(*) filter (where score = 1 and last like '%#' and last ~ p.re), 1 from g right join (values ('p', '^[a-h]'), ('n', '^N'), ('b', '^B'), ('r', '^(R|O)'), ('q', '^Q')) p(k, re) on true group by p.k
    union all select 'blitz', count(*) filter (where score = 1 and last like '%#' and n <= 30), 1 from g
    union all select 'ausdauer', count(*) filter (where score = 1 and n >= 120), 1 from g
    union all select 'aufgaben25', count(*), 25 from public.learn_progress where user_id = u and box > 0 and line ~ '^[tm]-'
    union all select 'aufgaben200', count(*), 200 from public.learn_progress where user_id = u and box > 0 and line ~ '^[tm]-'
    union all select 'endspiele', count(*), 8 from public.learn_progress where user_id = u and box > 0 and line ~ '^e-'
    union all select 'eroeffnungen', count(*), 5 from public.learn_progress where user_id = u and box > 0 and line !~ '^[tme]-'
    union all select 'fehler10', count(*), 10 from public.learn_progress where user_id = u and box > 0 and line ~ '^m-'
    union all select 'tag7', count(*), 7 from public.daily_results where user_id = u and ok
    union all select 'zeit10', coalesce(max(score), 0), 10 from public.rush_runs where user_id = u union all select 'zeit20', coalesce(max(score), 0), 20 from public.rush_runs where user_id = u
    union all select 'genau90', coalesce(max(acc), 0), 90 from public.reviews where user_id = u
    union all select 'team', count(*), 1 from public.team_games where u in (a, b) and score = 1
    union all select 'serie3', (public.streak(u)->>'best')::bigint, 3 union all select 'serie7', (public.streak(u)->>'best')::bigint, 7 union all select 'serie30', (public.streak(u)->>'best')::bigint, 30),
  neu as (insert into public.earned (user_id, id) select u, v.id from v where p_save and v.have >= v.need on conflict do nothing returning id, at)
  select v.id, least(v.have, v.need)::int, v.need, coalesce(e.at, neu.at), neu.id is not null from v left join public.earned e on e.user_id = u and e.id = v.id left join neu on neu.id = v.id;
end $$;
create or replace function public.my_stats() returns jsonb language sql stable security definer set search_path = '' as $$ select public.stats_of(auth.uid()) $$;
create or replace function public.badge_check() returns table (id text, have int, need int, at timestamptz, fresh boolean) language sql volatile security definer set search_path = '' as $$ select * from public.badges_of(public.me(), true) $$;
-- Fuer alle angemeldeten Mitglieder. Enthaelt nur Spielwerte, keine E-Mail und keine Kennungen.
create function public.player_stats(p_name text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid; v_name text;
begin
  perform public.me(); select id, username into v_id, v_name from public.profiles where lower(username) = lower(trim(p_name));
  if v_id is null then raise exception 'Diesen Spieler gibt es nicht.'; end if;
  return public.stats_of(v_id) || jsonb_build_object('name', v_name, 'me', v_id = auth.uid(), 'badges', (select jsonb_agg(b) from public.badges_of(v_id, false) b));
end $$;
revoke execute on function public.stats_of(uuid), public.badges_of(uuid, boolean), public.player_stats(text) from public, anon, authenticated;
grant execute on function public.player_stats(text) to authenticated;
