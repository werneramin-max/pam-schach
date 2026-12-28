-- Pam Schach, Etappe 4: Aufgaben nutzen dieselbe Fortschrittstabelle, dafuer braucht sie mehr Platz. Nach etappe-3.sql ausfuehren.
create or replace function public.learn_result(p_line text, p_ok boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.learn_progress; v_box int;
begin
  if not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'Bitte neu anmelden.'; end if;
  if (select count(*) from public.learn_progress where user_id = auth.uid()) >= 3000 then raise exception 'Zu viele Einträge.'; end if;
  insert into public.learn_progress (user_id, line) values (auth.uid(), p_line) on conflict do nothing;
  select * into v from public.learn_progress where user_id = auth.uid() and line = p_line for update;
  if p_ok and v.due > now() then return; end if;            -- vor dem Termin geuebt: Termin bleibt
  v_box := case when p_ok then least(5, v.box + 1) else 0 end;
  update public.learn_progress set box = v_box,
    due = now() + make_interval(days => (array[0,1,3,7,14,30])[v_box + 1]) where user_id = v.user_id and line = v.line;
end $$;
