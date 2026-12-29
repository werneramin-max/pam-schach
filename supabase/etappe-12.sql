-- Etappe 12: Benachrichtigungen, Revanche, Reaktionen, Aufgabe des Tages, Raetsel auf Zeit, eigene Fehler, Statistik, Abzeichen, Team gegen Bot.
-- Nach etappe-11.sql ausfuehren, danach die Edge Function "move" (index.ts und push.ts) neu veroeffentlichen.

-- ---------- Tabellen ----------
create table public.presence (  -- wer die App gerade offen vor sich hat, bekommt keine Benachrichtigung
  user_id uuid primary key references public.profiles(id) on delete cascade, at timestamptz not null default now()
);
create table public.push_subs (  -- ein Eintrag je Geraet. Nur echte Push-Dienste, damit der Server keine fremden Adressen aufruft.
  endpoint text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  p256dh text not null check (length(p256dh) between 20 and 200), auth text not null check (length(auth) between 8 and 100),
  created_at timestamptz not null default now(),
  constraint push_host check (length(endpoint) < 1200 and endpoint ~ '^https://([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/')
);
create index push_subs_user on public.push_subs (user_id);
create table public.push_keys (id int primary key default 1 check (id = 1), public_key text not null, private_key text not null); -- erzeugt die Edge Function selbst
create table public.says (  -- letzte Reaktion je Partie und Spieler
  game uuid not null, user_id uuid not null references public.profiles(id) on delete cascade,
  n int not null check (n between 0 and 7), at timestamptz not null default clock_timestamp(), primary key (game, user_id)
);
create table public.active_days (user_id uuid not null references public.profiles(id) on delete cascade, day date not null, primary key (user_id, day));
create table public.daily_results (
  user_id uuid not null references public.profiles(id) on delete cascade, day date not null, ok boolean not null, primary key (user_id, day)
);
create table public.rush_runs (
  id bigint generated always as identity primary key, user_id uuid not null references public.profiles(id) on delete cascade,
  score int not null check (score between 0 and 150), at timestamptz not null default now()
);
create index rush_runs_user on public.rush_runs (user_id, score desc);
create table public.own_tasks (  -- Stellungen aus eigenen Partien, in denen man danebenlag
  user_id uuid not null references public.profiles(id) on delete cascade, id text not null check (id ~ '^m-[0-9a-f]{12}$'),
  fen text not null check (length(fen) < 100 and fen ~ '^[1-8pnbrqkPNBRQK/]+ [wb] [KQkq-]+ [a-h1-8-]+ [0-9]+ [0-9]+$'),
  best text not null check (best ~ '^[a-h][1-8][a-h][1-8][nbrq]?$'), played text not null check (played ~ '^[a-hNBRQKO0-9x=+# -]{2,10}$'),
  foe text not null check (length(foe) <= 30), created_at timestamptz not null default clock_timestamp(), primary key (user_id, id)
);
create table public.reviews (
  user_id uuid not null references public.profiles(id) on delete cascade, game uuid not null, acc int not null check (acc between 0 and 100),
  at timestamptz not null default now(), primary key (user_id, game)
);
create table public.earned (user_id uuid not null references public.profiles(id) on delete cascade, id text not null, at timestamptz not null default now(), primary key (user_id, id));
create table public.team_games (  -- a und b ziehen abwechselnd fuer dieselbe Farbe, a faengt an. Ohne Elo.
  id uuid primary key default gen_random_uuid(),
  a uuid not null references public.profiles(id) on delete cascade, b uuid not null references public.profiles(id) on delete cascade,
  level int not null check (level between 1 and 17), color text not null check (color in ('w','b')), moves text[] not null default '{}',
  score numeric check (score in (0, 0.5, 1)), reason text, created_at timestamptz not null default now(), moved_at timestamptz not null default now(), check (a <> b)
);
create index team_games_a on public.team_games (a); create index team_games_b on public.team_games (b);
do $$ declare t text; begin
  foreach t in array array['presence','push_subs','push_keys','says','active_days','daily_results','rush_runs','own_tasks','reviews','earned','team_games'] loop
    execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop; end $$;
grant select, insert on public.push_keys to service_role; grant select, delete on public.push_subs to service_role; grant select on public.team_games to service_role;
alter table public.challenges add column rematch_of uuid references public.games(id) on delete cascade, add column noticed boolean not null default false;
create index challenges_rematch on public.challenges (rematch_of) where rematch_of is not null;
alter table public.games add column noticed text;

create function public.today() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Europe/Berlin')::date $$;
create function public.me() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin if not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'Bitte neu anmelden.'; end if; return auth.uid(); end $$;

-- ---------- Benachrichtigungen ----------
-- Alle zehn Sekunden, solange die App sichtbar ist. false beim Weggehen.
create function public.here(p_on boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_on then insert into public.presence (user_id) values (public.me()) on conflict (user_id) do update set at = now();
  else delete from public.presence where user_id = auth.uid(); end if;
end $$;
create function public.push_on(p_endpoint text, p_key text, p_auth text) returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.push_subs (endpoint, user_id, p256dh, auth) values (p_endpoint, public.me(), p_key, p_auth)
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  delete from public.push_subs where user_id = auth.uid() and endpoint not in (select endpoint from public.push_subs where user_id = auth.uid() order by created_at desc limit 8);
end $$;
create function public.push_off(p_endpoint text) returns void language sql security definer set search_path = '' as $$ delete from public.push_subs where endpoint = p_endpoint and user_id = auth.uid() $$;
-- Geraete eines Spielers, aber nur, wenn er die App nicht gerade offen hat. Nur fuer die Edge Function.
create function public.push_to(p_user uuid) returns table (endpoint text, p256dh text, auth text) language sql stable security definer set search_path = '' as $$
  select s.endpoint, s.p256dh, s.auth from public.push_subs s where s.user_id = p_user
    and not exists (select 1 from public.presence p where p.user_id = p_user and p.at > now() - interval '25 seconds')
$$;
-- Was soll der Gegner erfahren? Jeder Stand wird nur einmal gemeldet. Nur fuer die Edge Function.
create function public.game_notice(p_game uuid, p_user uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare g public.games; v_to uuid; v_text text; k text; v_foe text;
begin
  select * into g from public.games where id = p_game and p_user in (white, black) for update;
  if not found then return null; end if;
  k := cardinality(g.moves) || g.status || coalesce(g.draw_offer, ''); if g.noticed is not distinct from k then return null; end if;
  v_to := case when p_user = g.white then g.black else g.white end; if v_to is null then return null; end if;
  select username into v_foe from public.profiles where id = p_user;
  v_text := case when g.status = 'finished' then case when g.result = '*' then 'Die Partie wurde abgebrochen.' when g.result = '1/2-1/2' then 'Remis. Die Partie ist vorbei.' when (g.result = '1-0') = (v_to = g.white) then 'Du hast gewonnen!' else 'Du hast verloren.' end
    when g.draw_offer = (case when p_user = g.white then 'w' else 'b' end) then 'bietet dir Remis an.'
    when (cardinality(g.moves) % 2 = 0) = (v_to = g.white) and cardinality(g.moves) > 0 then 'hat gezogen. Du bist am Zug.' end;
  if v_text is null then return null; end if;
  update public.games set noticed = k where id = p_game;
  return jsonb_build_object('to', v_to, 'title', case when g.status = 'finished' then 'Partie gegen ' || v_foe else v_foe end, 'text', v_text, 'hash', '#/partie/' || g.id);
end $$;
create function public.challenge_notice(p_id uuid, p_user uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.challenges; v_name text;
begin
  update public.challenges set noticed = true where id = p_id and from_user = p_user and to_user is not null and status = 'open' and not noticed returning * into c;
  if not found then return null; end if;
  select username into v_name from public.profiles where id = p_user;
  return jsonb_build_object('to', c.to_user, 'title', v_name, 'text', case when c.rematch_of is null then 'lädt dich zu einer Partie ein.' else 'möchte Revanche.' end, 'hash', '#/duell/' || c.id);
end $$;

-- ---------- Revanche ----------
-- Farben getauscht, sonst alles gleich. Hat der andere schon gefragt, geht es sofort los. Antwort: {game_id} oder {challenge_id}
create function public.rematch(p_game uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare g public.games; c public.challenges; v_foe uuid; v_id uuid;
begin
  select * into g from public.games where id = p_game and auth.uid() in (white, black) for update;
  if not found or g.status <> 'finished' then raise exception 'Revanche geht erst nach der Partie.'; end if;
  v_foe := case when g.white = auth.uid() then g.black else g.white end; if v_foe is null then raise exception 'Diesen Spieler gibt es nicht mehr.'; end if;
  select * into c from public.challenges where rematch_of = p_game and (status = 'accepted' or (status = 'open' and created_at > now() - interval '24 hours')) order by created_at desc limit 1;
  if found then
    if c.status = 'accepted' and c.game_id is not null then return jsonb_build_object('game_id', c.game_id); end if;
    if c.status = 'open' and c.from_user = v_foe then return jsonb_build_object('game_id', public.accept_challenge(c.id)); end if;
    if c.status = 'open' then return jsonb_build_object('challenge_id', c.id); end if;
  end if;
  if (select count(*) from public.challenges where from_user = auth.uid() and status = 'open' and created_at > now() - interval '24 hours') >= 10 then raise exception 'Du hast schon 10 offene Einladungen.'; end if;
  insert into public.challenges (from_user, to_user, rated, color, base_ms, inc_ms, rematch_of)
    values (auth.uid(), v_foe, g.rated, case when g.white = auth.uid() then 'b' else 'w' end, g.base_ms, g.inc_ms, p_game) returning id into v_id;
  return jsonb_build_object('challenge_id', v_id);
end $$;

-- ---------- Reaktionen ----------
create function public.say(p_game uuid, p_n int) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.games where id = p_game and auth.uid() in (white, black)) and not exists (select 1 from public.team_games where id = p_game and auth.uid() in (a, b)) then raise exception 'Das ist nicht deine Partie.'; end if;
  if exists (select 1 from public.says where game = p_game and user_id = auth.uid() and at > now() - interval '2 seconds') then return; end if;
  delete from public.says where at < now() - interval '1 day';
  insert into public.says (game, user_id, n) values (p_game, auth.uid(), p_n) on conflict (game, user_id) do update set n = excluded.n, at = clock_timestamp();
end $$;
create function public.said(p_game uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('me', user_id = auth.uid(), 'n', n, 'at', at)), '[]') from public.says where game = p_game and at > now() - interval '8 seconds'
$$;

create or replace function public.get_game(p_game uuid) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select to_jsonb(g) || jsonb_build_object(
    'now', clock_timestamp(),
    'white_name', coalesce(w.username, 'Gelöscht'), 'black_name', coalesce(b.username, 'Gelöscht'),
    'white_now', w.elo, 'black_now', b.elo, 'says', public.said(g.id),
    'rematch', (select jsonb_build_object('mine', c.from_user = auth.uid(), 'game_id', c.game_id) from public.challenges c
      where c.rematch_of = g.id and (c.status = 'accepted' or (c.status = 'open' and c.created_at > now() - interval '24 hours')) order by c.created_at desc limit 1))
  from public.games g left join public.profiles w on w.id = g.white left join public.profiles b on b.id = g.black
  where g.id = p_game and auth.uid() in (g.white, g.black)
$$;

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
        select c.id, c.rated, c.color, c.base_ms, c.inc_ms, c.created_at, c.from_user = auth.uid() as mine, c.rematch_of is not null as rematch,
          f.username as from_name, t.username as to_name
        from public.challenges c join public.profiles f on f.id = c.from_user left join public.profiles t on t.id = c.to_user
        where c.status = 'open' and c.created_at > now() - interval '24 hours' and auth.uid() in (c.from_user, c.to_user)) x), '[]'),
    'invites', coalesce((select jsonb_agg(code order by created_at) from public.invite_codes
        where created_by = auth.uid() and used_at is null), '[]'))
$$;

-- ---------- Uebungstage und Serie ----------
create function public.mark_day(p_user uuid) returns void language sql security definer set search_path = '' as $$
  insert into public.active_days (user_id, day) select p_user, public.today() where p_user is not null on conflict do nothing
$$;
create function public.mark_played() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'bot_games' then perform public.mark_day(new.user_id);
  elsif new.result <> '*' then perform public.mark_day(new.white); perform public.mark_day(new.black); end if;
  return null;
end $$;
create trigger pam_day_bot after insert on public.bot_games for each row execute function public.mark_played();
create trigger pam_day_game after update of status on public.games for each row when (old.status = 'active' and new.status = 'finished') execute function public.mark_played();
insert into public.active_days (user_id, day)
  select user_id, (created_at at time zone 'Europe/Berlin')::date from public.bot_games
  union select u, (finished_at at time zone 'Europe/Berlin')::date from public.games, unnest(array[white, black]) u where status = 'finished' and result <> '*' and u is not null
  on conflict do nothing;
-- Laengste und aktuelle Folge von Tagen. Heute muss noch nichts passiert sein.
create function public.streak(p_user uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  with r as (select max(day) as last, count(*) as n from (select day, day - (row_number() over (order by day))::int as k from public.active_days where user_id = p_user) d group by k)
  select jsonb_build_object('now', coalesce((select n from r where last >= public.today() - 1), 0), 'best', coalesce(max(n), 0)) from r
$$;
create or replace function public.learn_result(p_line text, p_ok boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.learn_progress; v_box int;
begin
  perform public.mark_day(public.me());
  if (select count(*) from public.learn_progress where user_id = auth.uid()) >= 4000 then raise exception 'Zu viele Einträge.'; end if;
  insert into public.learn_progress (user_id, line) values (auth.uid(), p_line) on conflict do nothing;
  select * into v from public.learn_progress where user_id = auth.uid() and line = p_line for update;
  if p_ok and v.due > now() then return; end if;            -- vor dem Termin geuebt: Termin bleibt
  v_box := case when p_ok then least(5, v.box + 1) else 0 end;
  update public.learn_progress set box = v_box,
    due = now() + make_interval(days => (array[0,1,3,7,14,30])[v_box + 1]) where user_id = v.user_id and line = v.line;
end $$;

-- ---------- Aufgabe des Tages, Raetsel auf Zeit, eigene Fehler ----------
create function public.are_friends(p_other uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friends where accepted and ((from_user = auth.uid() and to_user = p_other) or (to_user = auth.uid() and from_user = p_other)))
$$;
create function public.daily_status() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('day', public.today(), 'mine', (select ok from public.daily_results where user_id = auth.uid() and day = public.today()), 'streak', public.streak(auth.uid()),
    'friends', coalesce((select jsonb_agg(jsonb_build_object('name', p.username, 'ok', r.ok) order by lower(p.username)) from public.profiles p
      left join public.daily_results r on r.user_id = p.id and r.day = public.today() where public.are_friends(p.id)), '[]'))
$$;
create function public.daily_save(p_ok boolean) returns void language plpgsql security definer set search_path = '' as $$
begin perform public.mark_day(public.me()); insert into public.daily_results (user_id, day, ok) values (auth.uid(), public.today(), p_ok) on conflict do nothing; end $$; -- der erste Versuch zaehlt
create function public.rush_save(p_score int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_best int;
begin
  perform public.mark_day(public.me()); select max(score) into v_best from public.rush_runs where user_id = auth.uid();
  insert into public.rush_runs (user_id, score) values (auth.uid(), p_score);
  delete from public.rush_runs where user_id = auth.uid() and id not in (select id from public.rush_runs where user_id = auth.uid() order by score desc, id limit 100);
  return jsonb_build_object('record', p_score > coalesce(v_best, 0), 'best', greatest(p_score, coalesce(v_best, 0)));
end $$;
create function public.rush_board() returns table (username text, best int, me boolean) language sql stable security definer set search_path = '' as $$
  select p.username, max(r.score), p.id = auth.uid() from public.rush_runs r join public.profiles p on p.id = r.user_id where auth.uid() is not null group by p.id order by max(r.score) desc, min(r.at) limit 50
$$;
create function public.review_save(p_game uuid, p_acc int, p_tasks jsonb) returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform public.me(); if jsonb_array_length(p_tasks) > 12 then raise exception 'Zu viele Einträge.'; end if;
  insert into public.reviews (user_id, game, acc) values (auth.uid(), p_game, p_acc) on conflict (user_id, game) do update set acc = excluded.acc;
  insert into public.own_tasks (user_id, id, fen, best, played, foe) select auth.uid(), x.id, x.fen, x.best, x.played, x.foe
    from jsonb_to_recordset(p_tasks) as x(id text, fen text, best text, played text, foe text) on conflict do nothing;
  get diagnostics n = row_count;
  delete from public.own_tasks where user_id = auth.uid() and id not in (select id from public.own_tasks where user_id = auth.uid() order by created_at desc limit 200);
  delete from public.reviews where user_id = auth.uid() and game not in (select game from public.reviews where user_id = auth.uid() order by at desc limit 500);
  return n;
end $$;
create function public.own_list() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'fen', fen, 'best', best, 'played', played, 'foe', foe, 'at', created_at) order by created_at desc), '[]') from public.own_tasks where user_id = auth.uid()
$$;

-- ---------- Team gegen Bot ----------
create function public.team_start(p_name text, p_level int, p_color text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_b uuid; v_id uuid;
begin
  perform public.me(); select id into v_b from public.profiles where lower(username) = lower(trim(p_name));
  if v_b is null or not public.are_friends(v_b) then raise exception 'Zu zweit spielen geht nur mit bestätigten Freunden.'; end if;
  if p_level is null or public.bot_elo(p_level) is null or p_color is null or p_color not in ('w','b','r') then raise exception 'Diese Partie gibt es nicht.'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if (select count(*) from public.team_games where a = auth.uid() and score is null) >= 5 then raise exception 'Du hast schon 5 offene Team-Partien.'; end if;
  insert into public.team_games (a, b, level, color) values (auth.uid(), v_b, p_level, case p_color when 'r' then (case when random() < 0.5 then 'w' else 'b' end) else p_color end) returning id into v_id;
  return v_id;
end $$;
create function public.team_json(t public.team_games) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', t.id, 'a', a.username, 'b', b.username, 'me', case when t.a = auth.uid() then 'a' else 'b' end, 'level', t.level, 'color', t.color, 'moves', t.moves, 'score', t.score, 'reason', t.reason, 'at', t.moved_at)
  from public.profiles a, public.profiles b where a.id = t.a and b.id = t.b
$$;
create function public.team_get(p_id uuid) returns jsonb language sql volatile security definer set search_path = '' as $$
  select public.team_json(t) || jsonb_build_object('says', public.said(t.id), 'now', clock_timestamp()) from public.team_games t where t.id = p_id and auth.uid() in (t.a, t.b)
$$;
create function public.team_list() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(public.team_json(x::public.team_games)), '[]') from (select * from public.team_games where auth.uid() in (a, b) order by (score is null) desc, moved_at desc limit 20) x
$$;
create function public.team_quit(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare t public.team_games;
begin
  select * into t from public.team_games where id = p_id and auth.uid() in (a, b) for update;
  if not found or t.score is not null then return; end if;
  if cardinality(t.moves) < 2 then delete from public.team_games where id = p_id; else update public.team_games set score = 0, reason = 'resign', moved_at = now() where id = p_id; end if;
end $$;
-- Nur die Edge Function "move" ruft das auf. Eigene Zuege: a und b abwechselnd. Den Zug des Bots darf jeder von beiden schicken.
create function public.apply_team_move(p_id uuid, p_user uuid, p_ply int, p_san text, p_score numeric, p_reason text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare t public.team_games; v_next uuid; v_name text; n int;
begin
  select * into t from public.team_games where id = p_id and p_user in (a, b) for update;
  if not found or t.score is not null then return jsonb_build_object('error', 'Die Partie ist schon beendet.'); end if;
  if cardinality(t.moves) <> p_ply then return jsonb_build_object('error', 'Die Stellung hat sich geändert.'); end if;
  if (p_ply % 2 = 0) = (t.color = 'w') and p_user <> (case when (p_ply / 2) % 2 = 0 then t.a else t.b end) then return jsonb_build_object('error', 'Dein Partner ist am Zug.'); end if;
  update public.team_games set moves = moves || p_san, score = p_score, reason = p_reason, moved_at = clock_timestamp() where id = p_id;
  if (p_ply % 2 = 0) = (t.color = 'w') then perform public.mark_day(p_user); end if;
  n := p_ply + 1; select username into v_name from public.profiles where id = p_user;
  if p_score is not null then v_next := case when p_user = t.a then t.b else t.a end;
  elsif (n % 2 = 0) = (t.color = 'w') then v_next := case when (n / 2) % 2 = 0 then t.a else t.b end; end if;
  if v_next is null or v_next = p_user then return jsonb_build_object('error', null); end if;
  return jsonb_build_object('error', null, 'note', jsonb_build_object('to', v_next, 'title', 'Team mit ' || v_name, 'text', case when p_score is null then 'Du bist am Zug.' when p_score = 1 then 'Ihr habt gewonnen!' when p_score = 0 then 'Ihr habt verloren.' else 'Remis. Die Partie ist vorbei.' end, 'hash', '#/team/' || p_id));
end $$;

-- ---------- Statistik und Abzeichen ----------
create function public.all_games(p_user uuid) returns table (at timestamptz, score numeric, color text, moves text[], delta int, foe text, level int, kind text)
language sql stable security definer set search_path = '' as $$
  select g.finished_at, case when g.result = '1/2-1/2' then 0.5 when (g.result = '1-0') = (g.white = p_user) then 1 else 0 end, case when g.white = p_user then 'w' else 'b' end, g.moves,
    case when g.white = p_user then g.white_delta else g.black_delta end, coalesce(o.username, 'Gelöscht'), null::int, 'friend'
  from public.games g left join public.profiles o on o.id = case when g.white = p_user then g.black else g.white end where g.status = 'finished' and g.result <> '*' and p_user in (g.white, g.black)
  union all select b.created_at, b.score, b.color, b.moves,
    -- Die zweite Einstufungspartie hat die Start-Elo gesetzt
    case when b.placement and b.created_at = (select max(created_at) from public.bot_games x where x.user_id = p_user and x.placement) and (select count(*) from public.bot_games x where x.user_id = p_user and x.placement) = 2
      then (select round(avg(public.bot_elo(x.level) + (x.score - 0.5) * 400))::int - 800 from public.bot_games x where x.user_id = p_user and x.placement) else b.delta end,
    null, b.level, case when b.rated then 'bot' when b.placement then 'start' else 'practice' end
  from public.bot_games b where b.user_id = p_user
$$;
create function public.my_stats() returns jsonb language sql stable security definer set search_path = '' as $$
  with g as (select * from public.all_games(auth.uid()))
  select jsonb_build_object('elo', p.elo, 'since', p.created_at, 'streak', public.streak(p.id),
    'curve', coalesce((select jsonb_agg(jsonb_build_object('at', x.at, 'd', x.delta, 'foe', x.foe, 'level', x.level, 'score', x.score, 'kind', x.kind) order by x.at) from (select * from g where delta is not null order by at desc limit 400) x), '[]'),
    'sums', coalesce((select jsonb_agg(s) from (select color, kind, count(*) filter (where score = 1) as w, count(*) filter (where score = 0.5) as d, count(*) filter (where score = 0) as l from g group by color, kind) s), '[]'),
    'acc', (select round(avg(acc)) from (select acc from public.reviews where user_id = p.id order by at desc limit 10) r), 'reviews', (select count(*) from public.reviews where user_id = p.id),
    'tasks', (select count(*) from public.learn_progress where user_id = p.id and box > 0 and line ~ '^[tm]-'), 'rush', (select max(score) from public.rush_runs where user_id = p.id))
  from public.profiles p where p.id = auth.uid()
$$;
-- Einmal verdient bleibt verdient. fresh = gerade eben neu.
create function public.badge_check() returns table (id text, have int, need int, at timestamptz, fresh boolean) language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare u uuid := public.me();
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
  neu as (insert into public.earned (user_id, id) select u, v.id from v where v.have >= v.need on conflict do nothing returning id, at)
  select v.id, least(v.have, v.need)::int, v.need, coalesce(e.at, neu.at), neu.id is not null from v left join public.earned e on e.user_id = u and e.id = v.id left join neu on neu.id = v.id;
end $$;

-- ---------- Rechte ----------
revoke execute on function public.today(), public.me(), public.here(boolean), public.push_on(text, text, text), public.push_off(text), public.push_to(uuid), public.game_notice(uuid, uuid), public.challenge_notice(uuid, uuid),
  public.rematch(uuid), public.say(uuid, int), public.said(uuid), public.mark_day(uuid), public.mark_played(), public.streak(uuid), public.are_friends(uuid), public.daily_status(), public.daily_save(boolean),
  public.rush_save(int), public.rush_board(), public.review_save(uuid, int, jsonb), public.own_list(), public.team_start(text, int, text), public.team_json(public.team_games), public.team_get(uuid), public.team_list(), public.team_quit(uuid),
  public.apply_team_move(uuid, uuid, int, text, numeric, text), public.all_games(uuid), public.my_stats(), public.badge_check() from public, anon, authenticated;
grant execute on function public.here(boolean), public.push_on(text, text, text), public.push_off(text), public.rematch(uuid), public.say(uuid, int), public.daily_status(), public.daily_save(boolean),
  public.rush_save(int), public.rush_board(), public.review_save(uuid, int, jsonb), public.own_list(), public.team_start(text, int, text), public.team_get(uuid), public.team_list(), public.team_quit(uuid),
  public.my_stats(), public.badge_check() to authenticated;
grant execute on function public.push_to(uuid), public.game_notice(uuid, uuid), public.challenge_notice(uuid, uuid), public.apply_team_move(uuid, uuid, int, text, numeric, text) to service_role;
