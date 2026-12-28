-- Pam Schach, Etappe 3: Lernfortschritt der Eroeffnungen. Nach etappe-2.sql einmal ausfuehren.
create table public.learn_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  line text not null check (line ~ '^[a-z0-9-]{3,40}$'),
  box int not null default 0 check (box between 0 and 5),   -- 0 = noch nicht sicher
  due timestamptz not null default now(),
  primary key (user_id, line)
);
alter table public.learn_progress enable row level security;
revoke all on public.learn_progress from anon, authenticated;

create function public.learn_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(line, jsonb_build_object('box', box, 'due', due <= now(), 'at', due)), '{}')
  from public.learn_progress where user_id = auth.uid()
$$;

-- Fehlerfrei: naechste Wiederholung nach 1, 3, 7, 14, 30 Tagen. Mit Fehlern: von vorn.
create function public.learn_result(p_line text, p_ok boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.learn_progress; v_box int;
begin
  if not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'Bitte neu anmelden.'; end if;
  if (select count(*) from public.learn_progress where user_id = auth.uid()) >= 300 then raise exception 'Zu viele Einträge.'; end if;
  insert into public.learn_progress (user_id, line) values (auth.uid(), p_line) on conflict do nothing;
  select * into v from public.learn_progress where user_id = auth.uid() and line = p_line for update;
  if p_ok and v.due > now() then return; end if;            -- vor dem Termin geuebt: Termin bleibt
  v_box := case when p_ok then least(5, v.box + 1) else 0 end;
  update public.learn_progress set box = v_box,
    due = now() + make_interval(days => (array[0,1,3,7,14,30])[v_box + 1]) where user_id = v.user_id and line = v.line;
end $$;
revoke execute on function public.learn_status(), public.learn_result(text, boolean) from public, anon, authenticated;
grant execute on function public.learn_status(), public.learn_result(text, boolean) to authenticated;
