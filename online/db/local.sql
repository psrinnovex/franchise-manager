-- Test only: stands in for the parts Supabase provides.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create role gate login password 'gate' noinherit; grant anon, authenticated, service_role to gate;
create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, pass text, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role; grant usage on schema public to anon, authenticated, service_role; grant all on auth.users to service_role;
create publication supabase_realtime;
