#!/bin/bash
# Démarre un vrai PostgreSQL + PostgREST (l'API de Supabase) pour les tests.
set -e
B=/usr/lib/postgresql/16/bin; D=/tmp/dtpg
su postgres -c "$B/pg_ctl -D $D -m immediate stop" >/dev/null 2>&1 || true
pkill postgrest || true
rm -rf $D; mkdir $D; chown postgres $D
su postgres -c "$B/initdb -D $D -A trust >/dev/null && $B/pg_ctl -D $D -o '-p 5544 -k /tmp' -l $D/log -w start >/dev/null"
P="psql -h /tmp -p 5544 -U postgres -v ON_ERROR_STOP=1 -q"
$P <<'S'
create role anon nologin; create role authenticated nologin; create role service nologin;
create role authenticator login noinherit; grant anon, authenticated to authenticator;
create schema auth; create schema extensions; grant usage on schema auth, extensions to anon, authenticated;
create table auth.users(id uuid primary key default gen_random_uuid(), email text unique, mdp text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims', true)::jsonb->>'sub','')::uuid $$;
grant execute on function auth.uid() to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
alter database postgres set search_path = "$user", public, extensions;
S
$P -f supabase/schema.sql
cat > /tmp/pgr/c.conf <<C
db-uri = "postgres://authenticator@localhost:5544/postgres"
db-schemas = "public"
db-anon-role = "anon"
jwt-secret = "un-secret-de-test-assez-long-pour-hs256-0123456789"
server-port = 3055
db-max-rows = 1000
C
setsid nohup /tmp/pgr/postgrest /tmp/pgr/c.conf >/tmp/pgr/log 2>&1 &
sleep 2; curl -s -o /dev/null -w "PostgREST %{http_code}\n" localhost:3055/camions
