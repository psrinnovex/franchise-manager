-- Test only: stands in for the parts Supabase provides.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create role gate login password 'gate' noinherit; grant anon, authenticated, service_role to gate;
create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, pass text, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role; grant usage on schema public to anon, authenticated, service_role; grant all on auth.users to service_role;
create publication supabase_realtime;
-- Stand-ins for pg_net and pg_cron. A call is kept in a table, and the test gate passes it on to the service as pg_net does.
create schema net; create table net.calls (id bigint generated always as identity, url text, body jsonb, headers jsonb); create schema cron; create table cron.jobs (name text, at text, run text);
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 5000) returns bigint language sql as $$ insert into net.calls (url, body, headers) values (url, body, headers); select pg_notify('net', ''); select 1::bigint $$;
create function cron.schedule(n text, a text, r text) returns bigint language sql as $$ insert into cron.jobs values (n, a, r); select 1::bigint $$;
-- Stands in for the list of files that Supabase keeps. gate.mjs writes what is in its file store here.
create schema storage; create table storage.objects (bucket_id text, name text, metadata jsonb, primary key (bucket_id, name));
