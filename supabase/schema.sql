-- Pam Schach: Datenbank. Einmal komplett im Supabase SQL Editor ausfuehren.
-- Am Ende erscheint der erste Einladungscode.
-- Grundsatz: Clients aendern Tabellen nie direkt, nur ueber die Funktionen hier.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_-]{3,20}$'),
  elo int not null default 800,
  rated_games int not null default 0,
  created_at timestamptz not null default now()
);
create unique index profiles_username_key on public.profiles (lower(username));

create table public.invite_codes (
  code text primary key,
  created_by uuid references public.profiles(id) on delete cascade,
  used_by uuid references public.profiles(id) on delete set null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.games (
  id uuid primary key default gen_random_uuid(),
  white uuid references public.profiles(id) on delete set null,
  black uuid references public.profiles(id) on delete set null,
  rated boolean not null,
  base_ms int, inc_ms int not null default 0,      -- base_ms null = ohne Zeitlimit
  white_ms int, black_ms int,
  turn_started_at timestamptz,                      -- Uhr laeuft erst nach je einem Zug
  fen text not null default 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  moves text[] not null default '{}',
  last_from text, last_to text,
  draw_offer text check (draw_offer in ('w','b')),
  status text not null default 'active' check (status in ('active','finished')),
  result text check (result in ('1-0','0-1','1/2-1/2','*')),
  reason text,
  white_elo int, black_elo int, white_delta int, black_delta int,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index games_white on public.games (white, created_at desc);
create index games_black on public.games (black, created_at desc);

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.profiles(id) on delete cascade,
  to_user uuid references public.profiles(id) on delete cascade,  -- null = per Link
  rated boolean not null,
  color text not null check (color in ('w','b','r')),
  base_ms int, inc_ms int not null default 0,
  status text not null default 'open' check (status in ('open','accepted','closed')),
  game_id uuid references public.games(id) on delete set null,
  created_at timestamptz not null default now()
);
create index challenges_to on public.challenges (to_user) where status = 'open';
create index challenges_from on public.challenges (from_user, created_at desc);

alter table public.profiles enable row level security;
alter table public.invite_codes enable row level security;
alter table public.games enable row level security;
alter table public.challenges enable row level security;
revoke all on public.profiles, public.invite_codes, public.games, public.challenges from anon, authenticated;
-- Nur fuer Live-Benachrichtigungen lesbar, und nur fuer Beteiligte.
grant select on public.games, public.challenges to authenticated;
create policy "eigene Partien" on public.games for select to authenticated
  using ((select auth.uid()) in (white, black));
create policy "eigene Einladungen" on public.challenges for select to authenticated
  using ((select auth.uid()) in (from_user, to_user));

-- ---------- Registrierung ----------
create function public.new_code() returns text language sql volatile set search_path = '' as
$$ select upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)) $$;

create function public.check_signup(p_code text, p_username text) returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.invite_codes where code = upper(trim(p_code)) and used_at is null)
    then return 'Dieser Einladungscode ist ungültig oder schon benutzt.'; end if;
  if p_username is null or p_username !~ '^[A-Za-z0-9_-]{3,20}$'
    then return 'Der Spielername braucht 3 bis 20 Zeichen: Buchstaben ohne Umlaute, Ziffern, _ oder -.'; end if;
  if exists (select 1 from public.profiles where lower(username) = lower(p_username))
    then return 'Dieser Spielername ist schon vergeben.'; end if;
  return null;
end $$;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_code text := upper(trim(new.raw_user_meta_data->>'invite'));
begin
  perform 1 from public.invite_codes where code = v_code and used_at is null for update;
  if not found then raise exception 'invalid invite code'; end if;
  insert into public.profiles (id, username) values (new.id, new.raw_user_meta_data->>'username');
  update public.invite_codes set used_by = new.id, used_at = now() where code = v_code;
  return new;
end $$;
create trigger pam_new_user after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.create_invite() returns text
language plpgsql security definer set search_path = '' as $$
declare v_code text := public.new_code();
begin
  if not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'Bitte neu anmelden.'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if (select count(*) from public.invite_codes where created_by = auth.uid() and used_at is null) >= 5
    then raise exception 'Du hast schon 5 offene Einladungscodes.'; end if;
  insert into public.invite_codes (code, created_by) values (v_code, auth.uid());
  return v_code;
end $$;

-- ---------- Partie beenden und Elo ----------
create function public.finish_game(p_game uuid, p_result text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games; w public.profiles; b public.profiles; s numeric; e numeric; dw int; db int;
begin
  select * into g from public.games where id = p_game for update;
  if g.status <> 'active' then return; end if;
  update public.games set status = 'finished', result = p_result, reason = p_reason,
    finished_at = now(), draw_offer = null, turn_started_at = null where id = p_game;
  if not g.rated or p_result = '*' or g.white is null or g.black is null then return; end if;
  perform 1 from public.profiles where id in (g.white, g.black) order by id for update;
  select * into w from public.profiles where id = g.white;
  select * into b from public.profiles where id = g.black;
  s := case p_result when '1-0' then 1 when '0-1' then 0 else 0.5 end;
  e := 1 / (1 + power(10::numeric, (b.elo - w.elo) / 400.0));
  dw := round((case when w.rated_games < 10 then 40 else 20 end) * (s - e));
  db := round((case when b.rated_games < 10 then 40 else 20 end) * (e - s));
  dw := greatest(dw, 100 - w.elo); db := greatest(db, 100 - b.elo);
  update public.profiles set elo = elo + dw, rated_games = rated_games + 1 where id = w.id;
  update public.profiles set elo = elo + db, rated_games = rated_games + 1 where id = b.id;
  update public.games set white_elo = w.elo, black_elo = b.elo, white_delta = dw, black_delta = db where id = p_game;
end $$;

-- Zeit abgelaufen? Dann beenden. Hat der Gegner nur noch den Koenig, ist es remis.
create function public.flag_if_out(p_game uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare g public.games; v_white boolean; v_left numeric; v_opp text;
begin
  select * into g from public.games where id = p_game for update;
  if g.status <> 'active' or g.base_ms is null or g.turn_started_at is null then return false; end if;
  v_white := cardinality(g.moves) % 2 = 0;
  v_left := (case when v_white then g.white_ms else g.black_ms end)
            - extract(epoch from clock_timestamp() - g.turn_started_at) * 1000;
  if v_left > 0 then return false; end if;
  if v_white then update public.games set white_ms = 0 where id = p_game;
  else update public.games set black_ms = 0 where id = p_game; end if;
  v_opp := regexp_replace(split_part(g.fen, ' ', 1), case when v_white then '[^qrbnp]' else '[^QRBNP]' end, '', 'g');
  perform public.finish_game(p_game,
    case when v_opp = '' then '1/2-1/2' when v_white then '0-1' else '1-0' end, 'timeout');
  return true;
end $$;

-- Nur die Edge Function "move" ruft das auf, nachdem sie den Zug geprueft hat.
create function public.apply_move(p_game uuid, p_user uuid, p_ply int, p_san text, p_from text, p_to text,
  p_fen text, p_result text, p_reason text) returns text
language plpgsql security definer set search_path = '' as $$
declare g public.games; v_white boolean; v_ms int;
begin
  select * into g from public.games where id = p_game for update;
  if not found or g.status <> 'active' then return 'Die Partie ist schon beendet.'; end if;
  if cardinality(g.moves) <> p_ply then return 'Die Stellung hat sich geändert.'; end if;
  v_white := p_ply % 2 = 0;
  if p_user is distinct from (case when v_white then g.white else g.black end) then return 'Du bist nicht am Zug.'; end if;
  if public.flag_if_out(p_game) then return 'Deine Zeit ist abgelaufen.'; end if;
  if g.base_ms is not null and g.turn_started_at is not null then
    v_ms := greatest(1, (case when v_white then g.white_ms else g.black_ms end)
            - extract(epoch from clock_timestamp() - g.turn_started_at) * 1000)::int + g.inc_ms;
  end if;
  update public.games set
    moves = moves || p_san, fen = p_fen, last_from = p_from, last_to = p_to,
    white_ms = case when v_white then coalesce(v_ms, white_ms) else white_ms end,
    black_ms = case when v_white then black_ms else coalesce(v_ms, black_ms) end,
    turn_started_at = case when base_ms is not null and p_ply >= 1 then clock_timestamp() end,
    draw_offer = case when draw_offer = (case when v_white then 'w' else 'b' end) then draw_offer end
  where id = p_game;
  if p_result is not null then perform public.finish_game(p_game, p_result, p_reason); end if;
  return null;
end $$;

-- ---------- Aktionen in der Partie ----------
create function public.game_action(p_game uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games; me text;
begin
  select * into g from public.games where id = p_game for update;
  me := case auth.uid() when g.white then 'w' when g.black then 'b' end;
  if me is null then raise exception 'Das ist nicht deine Partie.'; end if;
  if g.status <> 'active' or public.flag_if_out(p_game) then return; end if;
  case p_action
    when 'resign' then
      if cardinality(g.moves) < 2 then perform public.finish_game(p_game, '*', 'aborted');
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

create function public.get_game(p_game uuid) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select to_jsonb(g) || jsonb_build_object(
    'now', clock_timestamp(),
    'white_name', coalesce(w.username, 'Gelöscht'), 'black_name', coalesce(b.username, 'Gelöscht'),
    'white_now', w.elo, 'black_now', b.elo)
  from public.games g left join public.profiles w on w.id = g.white left join public.profiles b on b.id = g.black
  where g.id = p_game and auth.uid() in (g.white, g.black)
$$;

-- ---------- Einladungen zur Partie ----------
create function public.create_challenge(p_to text, p_rated boolean, p_color text, p_minutes int, p_inc int) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_to uuid; v_id uuid;
begin
  if not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'Bitte neu anmelden.'; end if;
  if p_minutes is not null and p_minutes not between 1 and 180 or coalesce(p_inc, 0) not between 0 and 60
    then raise exception 'Ungültige Bedenkzeit.'; end if;
  if nullif(trim(p_to), '') is not null then
    select id into v_to from public.profiles where lower(username) = lower(trim(p_to));
    if v_to is null then raise exception 'Diesen Spielernamen gibt es nicht.'; end if;
    if v_to = auth.uid() then raise exception 'Du kannst dich nicht selbst einladen.'; end if;
  end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if (select count(*) from public.challenges where from_user = auth.uid() and status = 'open'
      and created_at > now() - interval '24 hours') >= 10 then raise exception 'Du hast schon 10 offene Einladungen.'; end if;
  insert into public.challenges (from_user, to_user, rated, color, base_ms, inc_ms)
  values (auth.uid(), v_to, coalesce(p_rated, false), p_color, p_minutes * 60000,
          case when p_minutes is null then 0 else coalesce(p_inc, 0) * 1000 end) returning id into v_id;
  return v_id;
end $$;

create function public.get_challenge(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'from', p.username, 'elo', p.elo, 'mine', c.from_user = auth.uid(),
    'rated', c.rated, 'color', c.color, 'base_ms', c.base_ms, 'inc_ms', c.inc_ms, 'game_id',
    case when g.id is not null then c.game_id end,
    'open', c.status = 'open' and c.created_at > now() - interval '24 hours')
  from public.challenges c join public.profiles p on p.id = c.from_user
  left join public.games g on g.id = c.game_id and auth.uid() in (g.white, g.black)
  where c.id = p_id and (c.to_user is null or auth.uid() in (c.from_user, c.to_user))
$$;

create function public.accept_challenge(p_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c public.challenges; v_white boolean; v_game uuid;
begin
  if not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'Bitte neu anmelden.'; end if;
  select * into c from public.challenges where id = p_id for update;
  if not found or c.status <> 'open' or c.created_at < now() - interval '24 hours'
     or (c.to_user is not null and c.to_user <> auth.uid()) then raise exception 'Diese Einladung ist nicht mehr offen.'; end if;
  if c.from_user = auth.uid() then raise exception 'Das ist deine eigene Einladung.'; end if;
  v_white := case c.color when 'w' then true when 'b' then false else random() < 0.5 end;  -- Farbe des Einladenden
  insert into public.games (white, black, rated, base_ms, inc_ms, white_ms, black_ms)
  values (case when v_white then c.from_user else auth.uid() end, case when v_white then auth.uid() else c.from_user end,
          c.rated, c.base_ms, c.inc_ms, c.base_ms, c.base_ms) returning id into v_game;
  update public.challenges set status = 'accepted', game_id = v_game where id = p_id;
  return v_game;
end $$;

create function public.close_challenge(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.challenges set status = 'closed'
  where id = p_id and status = 'open' and auth.uid() in (from_user, to_user)
$$;

-- ---------- Uebersichten ----------
create function public.home() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'me', (select jsonb_build_object('id', id, 'username', username, 'elo', elo, 'rated_games', rated_games)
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

create function public.leaderboard() returns table (username text, elo int, rated_games int, wins bigint, draws bigint, losses bigint, me boolean)
language sql stable security definer set search_path = '' as $$
  select p.username, p.elo, p.rated_games,
    count(*) filter (where (g.white = p.id and g.result = '1-0') or (g.black = p.id and g.result = '0-1')),
    count(*) filter (where g.result = '1/2-1/2'),
    count(*) filter (where (g.white = p.id and g.result = '0-1') or (g.black = p.id and g.result = '1-0')),
    p.id = auth.uid()
  from public.profiles p left join public.games g on p.id in (g.white, g.black) and g.rated and g.status = 'finished'
  where auth.uid() is not null
  group by p.id order by (p.rated_games > 0) desc, p.elo desc, p.username limit 200
$$;

create function public.head_to_head() returns table (opponent text, wins bigint, draws bigint, losses bigint)
language sql stable security definer set search_path = '' as $$
  select o.username,
    count(*) filter (where (g.white = auth.uid()) = (g.result = '1-0') and g.result <> '1/2-1/2'),
    count(*) filter (where g.result = '1/2-1/2'),
    count(*) filter (where (g.white = auth.uid()) <> (g.result = '1-0') and g.result <> '1/2-1/2')
  from public.games g join public.profiles o on o.id = case when g.white = auth.uid() then g.black else g.white end
  where auth.uid() in (g.white, g.black) and g.status = 'finished' and g.result <> '*'
  group by o.id order by count(*) desc
$$;

-- ---------- Rechte ----------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.check_signup(text, text) to anon, authenticated;
grant execute on function public.create_invite(), public.game_action(uuid, text), public.get_game(uuid),
  public.create_challenge(text, boolean, text, int, int), public.get_challenge(uuid), public.accept_challenge(uuid),
  public.close_challenge(uuid), public.home(), public.leaderboard(), public.head_to_head() to authenticated;
grant select on public.games to service_role;
grant execute on function public.apply_move(uuid, uuid, int, text, text, text, text, text, text) to service_role;

alter publication supabase_realtime add table public.games, public.challenges;

insert into public.invite_codes (code) values (public.new_code()) returning code as "Dein erster Einladungscode";
