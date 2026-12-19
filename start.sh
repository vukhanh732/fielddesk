#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
docker compose up -d --wait
test -f operations/.env || cp operations/.env.example operations/.env
test -x operations/node_modules/.bin/next || (cd operations && npm ci)
test -x security/web/node_modules/.bin/vite || (cd security/web && npm ci)
if ! test -x security/.venv/bin/uvicorn; then
  if command -v uv >/dev/null; then
    (cd security && uv venv .venv && uv pip install -r api/requirements.txt)
  else
    (cd security && python3 -m venv .venv && .venv/bin/pip install -r api/requirements.txt)
  fi
fi
export APP_ORIGIN=http://localhost:3300
(cd operations && npm run migrate)
(cd security/web && npm run build)
(
 cd security
 export DATABASE_URL=postgresql+psycopg://postgres@127.0.0.1:56432/security
 .venv/bin/alembic -c api/alembic.ini upgrade head
 exec .venv/bin/uvicorn app.main:app --app-dir api --host 127.0.0.1 --port 8300
) &
api=$!
trap 'kill "$api" 2>/dev/null || true' EXIT
cd operations
./node_modules/.bin/next dev --webpack -H localhost -p 3300
