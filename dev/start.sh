#!/bin/bash
# Startet die Testumgebung mit leerer Datenbank. PGRST = Pfad zum Programm postgrest.
set -e; cd "$(dirname "$0")"; W=${W:-$(mktemp -d)}; PGBIN=$(ls -d /usr/lib/postgresql/*/bin | tail -1)
chmod 755 "$W"; mkdir -p "$W/pg"; chown postgres "$W/pg"
su postgres -c "$PGBIN/initdb -D $W/pg -A trust >/dev/null && $PGBIN/pg_ctl -D $W/pg -o '-p 5544 -k /tmp' -l $W/pg/log -w start >/dev/null"
export DB=postgres://postgres@localhost:5544/postgres SECRET=nur-fuer-lokale-tests-nur-fuer-lokale-tests
psql "$DB" -qv ON_ERROR_STOP=1 -f stub.sql; psql "$DB" -qAtv ON_ERROR_STOP=1 -f ../supabase/schema.sql | tail -1 > "$W/code"; psql "$DB" -qv ON_ERROR_STOP=1 -f ../supabase/etappe-2.sql -f ../supabase/etappe-3.sql -f ../supabase/etappe-4.sql -f ../supabase/etappe-5.sql -f ../supabase/etappe-6.sql -f ../supabase/etappe-7.sql -f ../supabase/etappe-8.sql -f ../supabase/etappe-9.sql -f ../supabase/etappe-10.sql -f ../supabase/etappe-11.sql -f ../supabase/etappe-12.sql -f ../supabase/etappe-13.sql -f ../supabase/etappe-14.sql -f ../supabase/etappe-15.sql
PGRST_DB_URI=postgres://authenticator:x@localhost:5544/postgres PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon PGRST_JWT_SECRET=$SECRET PGRST_SERVER_PORT=3999 "$PGRST" >"$W/rest.log" 2>&1 &
SUPABASE_URL=http://localhost:8080 SUPABASE_SERVICE_ROLE_KEY=$(node server.mjs service) npx deno run -A --node-modules-dir=none --no-lock ../supabase/functions/move/index.ts >"$W/fn.log" 2>&1 &
SUPABASE_URL=http://localhost:8080 SUPABASE_SERVICE_ROLE_KEY=$(node server.mjs service) ANTHROPIC_API_KEY=test ANTHROPIC_BASE_URL=http://localhost:8002 PORT=8001 npx deno run -A --node-modules-dir=none --no-lock coach-port.ts >"$W/coach.log" 2>&1 &
node claude-attrappe.mjs >"$W/claude.log" 2>&1 &
echo "Einladungscode: $(cat "$W/code")"; exec node server.mjs
