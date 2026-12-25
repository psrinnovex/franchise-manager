-- Test only: stands in for the parts Supabase provides.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create role gate login password 'gate' noinherit; grant anon, authenticated, service_role to gate;
create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, pass text, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role; grant usage on schema public to anon, authenticated, service_role; grant all on auth.users to service_role;
create publication supabase_realtime;
-- Stand-ins for Supabase's pg_net and pg_cron: the test copy passes the call on after the save, and the tests move the clock themselves.
create schema net; create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{"Content-Type": "application/json"}', timeout_milliseconds int default 5000) returns bigint language plpgsql as $$ begin perform pg_notify('net', jsonb_build_object('url', url, 'body', body, 'headers', headers)::text); return 1; end $$;
create schema cron; create table cron.job (jobname text primary key, schedule text, command text); create table cron.job_run_details (end_time timestamptz);
create function cron.schedule(job_name text, schedule text, command text) returns bigint language sql as $$ insert into cron.job values ($1, $2, $3) on conflict (jobname) do update set schedule = $2, command = $3 returning 1::bigint $$;
