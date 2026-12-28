-- Pam Schach, Etappe 8: Freunden beim Spielen zuschauen. Nach etappe-7.sql ausfuehren.
alter table public.profiles add column watchable boolean not null default true;  -- Freunde duerfen zuschauen
alter table public.games add column moved_at timestamptz;

create table public.bot_watch (  -- die zuletzt gespielte Bot-Partie pro Spieler, nur zum Zuschauen
  user_id uuid primary key references public.profiles(id) on delete cascade,
  id uuid not null,
  kind text not null check (kind in ('rated','placement','practice')),
  level int not null check (level between 1 and 7),
  color text not null check (color in ('w','b')),
  moves text[] not null,
  score numeric check (score in (0, 0.5, 1)),
  updated_at timestamptz not null default now()
);
create index bot_watch_id on public.bot_watch (id);
alter table public.bot_watch enable row level security;
revoke all on public.bot_watch from anon, authenticated;

create function public.mark_moved() returns trigger language plpgsql set search_path = '' as $$
begin new.moved_at := clock_timestamp(); return new; end $$;
create trigger pam_moved before update of moves on public.games for each row execute function public.mark_moved();

-- Gewertete Bot-Partien liegen schon auf dem Server und werden von dort uebernommen
create function public.mirror_bot_live() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.bot_watch (user_id, id, kind, level, color, moves) values (new.user_id, new.id, 'rated', new.level, new.color, new.moves)
  on conflict (user_id) do update set id = excluded.id, kind = 'rated', level = excluded.level, color = excluded.color, moves = excluded.moves, score = null, updated_at = clock_timestamp();
  return new;
end $$;
create trigger pam_mirror_bot after insert or update on public.bot_live for each row execute function public.mirror_bot_live();

create function public.mirror_bot_end() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.rated then update public.bot_watch set score = new.score, updated_at = clock_timestamp()
    where user_id = new.user_id and kind = 'rated' and moves = new.moves; end if;
  return new;
end $$;
create trigger pam_mirror_bot_end after insert on public.bot_games for each row execute function public.mirror_bot_end();

-- Uebungs- und Einstufungspartien meldet der Browser. Das dient nur dem Zuschauen und aendert keine Elo.
create function public.share_bot(p_id uuid, p_level int, p_color text, p_moves text[], p_placement boolean, p_score numeric) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'Bitte neu anmelden.'; end if;
  if cardinality(p_moves) > 1000 or array_to_string(p_moves, ' ', '?') !~ '^[a-hNBRQKO0-9x=+# -]*$' then raise exception 'Diese Partie passt nicht.'; end if;
  insert into public.bot_watch (user_id, id, kind, level, color, moves, score)
  values (auth.uid(), p_id, case when p_placement then 'placement' else 'practice' end, p_level, p_color, p_moves, p_score)
  on conflict (user_id) do update set id = excluded.id, kind = excluded.kind, level = excluded.level, color = excluded.color,
    moves = excluded.moves, score = excluded.score, updated_at = clock_timestamp();
end $$;

-- Darf ich diesem Spieler zuschauen? Nur bestaetigte Freunde, und nur wenn er es erlaubt.
create function public.may_watch(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friends f join public.profiles p on p.id = p_user and p.watchable
    where f.accepted and ((f.from_user = auth.uid() and f.to_user = p_user) or (f.to_user = auth.uid() and f.from_user = p_user)))
$$;

-- Laufende Partien meiner Freunde. Duelle nur, wenn auch der Gegner Zuschauer erlaubt.
create function public.friends_live() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('watchable', (select watchable from public.profiles where id = auth.uid()),
    'games', coalesce((select jsonb_agg(x order by x.at desc) from (
      select g.id, 'duel' as kind, case when public.may_watch(g.white) then w.username else b.username end as name,
        case when public.may_watch(g.white) then b.username else w.username end as opponent, null::int as level,
        g.rated, g.base_ms, g.inc_ms, cardinality(g.moves) as ply, coalesce(g.moved_at, g.created_at) as at
      from public.games g join public.profiles w on w.id = g.white join public.profiles b on b.id = g.black
      where g.status = 'active' and coalesce(g.moved_at, g.created_at) > now() - interval '1 day' and w.watchable and b.watchable
        and auth.uid() not in (g.white, g.black) and (public.may_watch(g.white) or public.may_watch(g.black))
      union all
      select t.id, t.kind, p.username, null, t.level, t.kind = 'rated', null, 0, cardinality(t.moves), t.updated_at
      from public.bot_watch t join public.profiles p on p.id = t.user_id
      where t.score is null and cardinality(t.moves) > 0 and t.updated_at > now() - interval '10 minutes' and public.may_watch(t.user_id)
      ) x), '[]'))
$$;

create function public.watch_game(p_id uuid) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select coalesce(
    (select jsonb_build_object('kind', 'duel', 'friend', case when public.may_watch(g.white) then 'w' else 'b' end,
        'white_name', w.username, 'black_name', b.username, 'white_elo', w.elo, 'black_elo', b.elo,
        'rated', g.rated, 'base_ms', g.base_ms, 'inc_ms', g.inc_ms, 'white_ms', g.white_ms, 'black_ms', g.black_ms,
        'turn_started_at', g.turn_started_at, 'now', clock_timestamp(), 'moves', g.moves, 'over', g.status <> 'active', 'result', g.result, 'reason', g.reason)
      from public.games g join public.profiles w on w.id = g.white join public.profiles b on b.id = g.black
      where g.id = p_id and w.watchable and b.watchable and (public.may_watch(g.white) or public.may_watch(g.black))),
    (select jsonb_build_object('kind', t.kind, 'friend', t.color, 'name', p.username, 'elo', p.elo, 'level', t.level, 'moves', t.moves,
        'over', t.score is not null, 'score', t.score)
      from public.bot_watch t join public.profiles p on p.id = t.user_id where t.id = p_id and public.may_watch(t.user_id) limit 1))
$$;

create function public.set_watchable(p_on boolean) returns void
language sql security definer set search_path = '' as $$
  update public.profiles set watchable = coalesce(p_on, false) where id = auth.uid()
$$;

revoke execute on function public.mark_moved(), public.mirror_bot_live(), public.mirror_bot_end(), public.may_watch(uuid),
  public.share_bot(uuid, int, text, text[], boolean, numeric), public.friends_live(), public.watch_game(uuid), public.set_watchable(boolean) from public, anon, authenticated;
grant execute on function public.share_bot(uuid, int, text, text[], boolean, numeric), public.friends_live(),
  public.watch_game(uuid), public.set_watchable(boolean) to authenticated;
