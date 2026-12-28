-- Pam Schach, Etappe 9: Beim Zuschauen zeigt die App, wer besser steht. In einer eigenen Partie darf man deshalb
-- nicht "zuschauen", sonst haette man dort Computerhilfe. Nach etappe-8.sql ausfuehren.
create or replace function public.watch_game(p_id uuid) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select coalesce(
    (select jsonb_build_object('kind', 'duel', 'friend', case when public.may_watch(g.white) then 'w' else 'b' end,
        'white_name', w.username, 'black_name', b.username, 'white_elo', w.elo, 'black_elo', b.elo,
        'rated', g.rated, 'base_ms', g.base_ms, 'inc_ms', g.inc_ms, 'white_ms', g.white_ms, 'black_ms', g.black_ms,
        'turn_started_at', g.turn_started_at, 'now', clock_timestamp(), 'moves', g.moves, 'over', g.status <> 'active', 'result', g.result, 'reason', g.reason)
      from public.games g join public.profiles w on w.id = g.white join public.profiles b on b.id = g.black
      where g.id = p_id and auth.uid() not in (g.white, g.black) and w.watchable and b.watchable and (public.may_watch(g.white) or public.may_watch(g.black))),
    (select jsonb_build_object('kind', t.kind, 'friend', t.color, 'name', p.username, 'elo', p.elo, 'level', t.level, 'moves', t.moves,
        'over', t.score is not null, 'score', t.score)
      from public.bot_watch t join public.profiles p on p.id = t.user_id where t.id = p_id and public.may_watch(t.user_id) limit 1))
$$;
