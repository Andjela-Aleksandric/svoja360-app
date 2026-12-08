#!/usr/bin/env bash
# Local stack for macOS without Docker: Postgres 16 from Homebrew, PostgREST, the auth and storage
# stand-ins from this folder and the gateway on http://127.0.0.1:54321.
#   scripts/local-supabase/dev-stack.sh start   starts everything (first run creates and seeds the database)
#   scripts/local-supabase/dev-stack.sh stop    stops everything
#   scripts/local-supabase/dev-stack.sh reset   deletes the local database and files, then starts again
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="$(cd "$HERE/../.." && pwd)"
DATA="$APP/.local-supabase"
export PGBIN="${PGBIN:-$(brew --prefix postgresql@16 2>/dev/null || echo /opt/homebrew/opt/postgresql@16)/bin}"
export LC_ALL=en_US.UTF-8 LANG=en_US.UTF-8
export PGPORT_LOCAL=54322 REST_PORT=54330 AUTH_PORT=9999 STORAGE_PORT=54333 GATEWAY_PORT=54321
export STORAGE_DIR="$DATA/storage"
PG=("$PGBIN/psql" -h 127.0.0.1 -p "$PGPORT_LOCAL" -U postgres -d postgres -v ON_ERROR_STOP=1 -q -X)

stop() {
  for f in "$DATA"/*.pid; do [ -f "$f" ] && kill "$(cat "$f")" 2>/dev/null || true; rm -f "$f"; done
  [ -d "$DATA/pgdata" ] && "$PGBIN/pg_ctl" -D "$DATA/pgdata" -m fast stop >/dev/null 2>&1 || true
  echo "stopped"
}

bg() { # name, command...
  local name=$1; shift
  nohup "$@" > "$DATA/logs/$name.log" 2>&1 &
  echo $! > "$DATA/$name.pid"
}

start() {
  command -v postgrest >/dev/null || { echo "PostgREST is missing: brew install postgrest"; exit 1; }
  [ -x "$PGBIN/initdb" ] || { echo "Postgres 16 is missing: brew install postgresql@16"; exit 1; }
  mkdir -p "$DATA/logs" "$STORAGE_DIR"
  if [ ! -f "$DATA/keys.env" ]; then
    local secret; secret=$(openssl rand -hex 32)
    {
      echo "JWT_SECRET=$secret"
      echo "ANON_KEY=$(JWT_SECRET=$secret node -e 'console.log(require(process.argv[1]).sign({role:"anon",iss:"local",iat:1700000000,exp:2000000000}))' "$HERE/stub-lib.js")"
      echo "SERVICE_KEY=$(JWT_SECRET=$secret node -e 'console.log(require(process.argv[1]).sign({role:"service_role",iss:"local",iat:1700000000,exp:2000000000}))' "$HERE/stub-lib.js")"
    } > "$DATA/keys.env"
  fi
  set -a; source "$DATA/keys.env"; set +a

  local fresh=0
  if [ ! -d "$DATA/pgdata" ]; then
    "$PGBIN/initdb" -D "$DATA/pgdata" -U postgres -A trust -E UTF8 >/dev/null
    fresh=1
  fi
  "$PGBIN/pg_ctl" -D "$DATA/pgdata" status >/dev/null 2>&1 || "$PGBIN/pg_ctl" -D "$DATA/pgdata" \
    -o "-p $PGPORT_LOCAL -c unix_socket_directories='' -c listen_addresses=127.0.0.1" -l "$DATA/logs/postgres.log" -w start >/dev/null

  if [ "$fresh" = 1 ]; then
    "${PG[@]}" <<'SQL'
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;
create role authenticator login noinherit password 'postgres';
grant anon, authenticated, service_role to authenticator;
SQL
    "${PG[@]}" -f "$APP/supabase/tests/00_supabase_stubs.sql"
    for f in "$APP"/supabase/migrations/*.sql; do echo "migrate $(basename "$f")"; "${PG[@]}" -f "$f"; done
    "${PG[@]}" -f "$HERE/bootstrap-post.sql"
    if [ "${SEED:-1}" = 1 ]; then
      # Demo accounts. Everyone signs in with code 123456, see auth-stub.js.
      "${PG[@]}" <<'SQL'
insert into public.coach_allowlist (email) values ('trener@demo.local');
insert into public.clients (full_name, email, phone_e164) values
  ('Jelena Demo', 'jelena@demo.local', '+381641112233'),
  ('Marija Demo', 'marija@demo.local', '+381641112244'),
  ('Ivana Demo', 'ivana@demo.local', '+381641112255');
insert into auth.users (email, raw_user_meta_data) values
  ('trener@demo.local', '{"full_name":"Trener Demo"}'),
  ('jelena@demo.local', '{"full_name":"Jelena Demo"}');
SQL
      "${PG[@]}" -f "$HERE/demo-seed.sql"
      echo "seeded"
    fi
  fi

  cat > "$DATA/postgrest.conf" <<CONF
db-uri = "postgres://authenticator:postgres@127.0.0.1:$PGPORT_LOCAL/postgres"
db-schemas = "public"
db-anon-role = "anon"
jwt-secret = "$JWT_SECRET"
server-host = "127.0.0.1"
server-port = $REST_PORT
db-pool = 10
CONF
  bg postgrest postgrest "$DATA/postgrest.conf"
  bg auth node "$HERE/auth-stub.js"
  bg storage node "$HERE/storage-stub.js"
  bg gateway node "$HERE/gateway.js"
  for _ in $(seq 1 40); do curl -s -o /dev/null "http://127.0.0.1:$REST_PORT/" && break; sleep 0.25; done

  cat > "$DATA/app.env" <<ENV
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:$GATEWAY_PORT
NEXT_PUBLIC_SUPABASE_ANON_KEY=$ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=$SERVICE_KEY
NEXT_PUBLIC_SITE_URL=http://localhost:3000
ENV
  echo "auth:    $(curl -s "http://127.0.0.1:$GATEWAY_PORT/auth/v1/health")"
  echo "rest:    $(curl -s -o /dev/null -w '%{http_code}' -H "apikey: $ANON_KEY" "http://127.0.0.1:$GATEWAY_PORT/rest/v1/")"
  echo "storage: $(curl -s "http://127.0.0.1:$STORAGE_PORT/status")"
  echo "app env: $DATA/app.env (copy to .env.local or load it before npm run dev)"
}

case "${1:-start}" in
  start) start ;;
  stop) stop ;;
  reset) stop; rm -rf "$DATA/pgdata" "$DATA/storage" "$DATA/logs"; start ;;
  *) echo "usage: $0 start|stop|reset"; exit 1 ;;
esac
