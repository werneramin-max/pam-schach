-- Etappe 15: Gemerkte Stellungen vom Trainingsbrett. Nach etappe-14.sql ausfuehren.
create table public.boards (
  id uuid primary key, user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (length(name) between 1 and 60), start text not null check (length(start) <= 100), moves text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index boards_user on public.boards (user_id, created_at desc);
alter table public.boards enable row level security;
revoke all on public.boards from anon, authenticated;
create function public.board_list() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'start', start, 'moves', moves) order by created_at desc), '[]') from public.boards where user_id = auth.uid()
$$;
create function public.board_save(p_id uuid, p_name text, p_start text, p_moves text[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.profiles where id = auth.uid() for update; if not found then raise exception 'Bitte neu anmelden.'; end if;
  if length(btrim(coalesce(p_name, ''))) not between 1 and 60 then raise exception 'Gib der Stellung einen Namen mit höchstens 60 Zeichen.'; end if;
  if length(coalesce(p_start, '')) > 100 or p_moves is null or length(array_to_string(p_moves, ' ')) > 9000 then raise exception 'Diese Zugfolge ist zu lang.'; end if;
  if (select count(*) from public.boards where user_id = auth.uid()) >= 100 then raise exception 'Mehr als 100 Stellungen gehen nicht. Lösche zuerst eine alte.'; end if;
  insert into public.boards (id, user_id, name, start, moves) values (p_id, auth.uid(), btrim(p_name), coalesce(p_start, ''), p_moves) on conflict (id) do nothing;
end $$;
create function public.board_delete(p_id uuid) returns void language sql security definer set search_path = '' as $$ delete from public.boards where id = p_id and user_id = auth.uid() $$;
revoke execute on function public.board_list(), public.board_save(uuid, text, text, text[]), public.board_delete(uuid) from public, anon, authenticated;
grant execute on function public.board_list(), public.board_save(uuid, text, text, text[]), public.board_delete(uuid) to authenticated;
