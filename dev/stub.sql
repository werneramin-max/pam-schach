create role anon; create role authenticated; create role service_role bypassrls; create role authenticator login noinherit password 'x'; grant anon,authenticated,service_role to authenticator;
create schema auth; create table auth.users(id uuid primary key default gen_random_uuid(), email text unique, pw text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims',true)::json->>'sub','')::uuid $$;
grant usage on schema auth,public to anon,authenticated,service_role; grant execute on function auth.uid() to anon,authenticated,service_role;
alter default privileges in schema public grant all on tables to anon,authenticated,service_role; alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;
create publication supabase_realtime;
