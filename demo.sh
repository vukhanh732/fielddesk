#!/usr/bin/env bash
set -euo pipefail
export APP_ORIGIN="${RENDER_EXTERNAL_URL:-${APP_ORIGIN:?Set APP_ORIGIN}}" DEMO_MODE=true DESKFLOW_MODE=demo
export PGDATA="$(mktemp -d)" PGUSER=node PGHOST=127.0.0.1
initdb --auth=trust --encoding=UTF8 --locale=C >/dev/null
pg_ctl -o "-k $PGDATA -h 127.0.0.1 -c shared_buffers=16MB -c max_connections=24 -c jit=off" -w start
createdb operations
createdb security
for migration in migrations/*/migration.sql; do psql -v ON_ERROR_STOP=1 -d operations -f "$migration"; done
export DATABASE_URL=postgresql+psycopg://node@127.0.0.1/security
alembic -c api/alembic.ini upgrade head
uvicorn app.main:app --app-dir api --host 127.0.0.1 --port 8300 --no-access-log &
api=$!
export DATABASE_URL='postgresql://node@127.0.0.1/operations?connection_limit=4'
HOSTNAME=0.0.0.0 PORT=${PORT:-10000} node desk/server.js &
desk=$!
trap 'kill "$api" "$desk" 2>/dev/null || true; pg_ctl stop -m fast' EXIT
wait -n
exit 1
