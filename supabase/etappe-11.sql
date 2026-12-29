-- Etappe 11: Coach zum Reden. Zaehlt die Fragen und sperrt den Coach, solange eine Partie laeuft, in der er nicht helfen darf.
-- Es werden nur Zahlen gespeichert, keine Fragen und keine Antworten.
create table public.coach_usage (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null default (now() at time zone 'Europe/Berlin')::date,
  n int not null default 0,
  primary key (user_id, day)
);
alter table public.coach_usage enable row level security;
revoke all on public.coach_usage from public, anon, authenticated;

-- Eine Frage verbuchen. Antwort: {error} oder {left}. Grenzen: 30 Fragen pro Person und Tag, 300 pro Monat fuer alle zusammen.
create function public.coach_take(p_user uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_day date := (now() at time zone 'Europe/Berlin')::date; v_n int;
begin
  if not exists (select 1 from public.profiles where id = p_user) then return jsonb_build_object('error', 'Bitte neu anmelden.'); end if;
  if exists (select 1 from public.games where status = 'active' and p_user in (white, black)) then
    return jsonb_build_object('error', 'Du hast noch eine Partie gegen einen Freund offen. So lange sagt der Coach nichts.'); end if;
  if exists (select 1 from public.bot_live where user_id = p_user)
    or exists (select 1 from public.bot_watch where user_id = p_user and kind = 'placement' and score is null and updated_at > now() - interval '30 minutes') then
    return jsonb_build_object('error', 'Du hast noch eine Partie offen, die für deine Elo zählt. So lange sagt der Coach nichts.'); end if;
  perform pg_advisory_xact_lock(1101); -- Zaehlen und Verbuchen gehoeren zusammen, auch bei gleichzeitigen Fragen
  if (select coalesce(sum(n), 0) from public.coach_usage where day >= date_trunc('month', v_day)::date) >= 300 then
    return jsonb_build_object('error', 'Für diesen Monat sind alle Fragen an den Coach aufgebraucht.'); end if;
  select n into v_n from public.coach_usage where user_id = p_user and day = v_day;
  if coalesce(v_n, 0) >= 30 then return jsonb_build_object('error', 'Für heute sind deine 30 Fragen aufgebraucht. Morgen geht es weiter.'); end if;
  insert into public.coach_usage (user_id, day, n) values (p_user, v_day, 1)
    on conflict (user_id, day) do update set n = public.coach_usage.n + 1 returning n into v_n;
  return jsonb_build_object('left', 30 - v_n);
end $$;

-- Kam keine Antwort, zaehlt die Frage nicht
create function public.coach_refund(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  update public.coach_usage set n = greatest(0, n - 1) where user_id = p_user and day = (now() at time zone 'Europe/Berlin')::date
$$;
revoke execute on function public.coach_take(uuid), public.coach_refund(uuid) from public, anon, authenticated;
grant execute on function public.coach_take(uuid), public.coach_refund(uuid) to service_role;
