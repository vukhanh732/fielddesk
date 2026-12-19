#!/bin/sh
set -eu
set -a
. ./.env.lab
set +a
test "$DESKFLOW_MODE" = lab
exec next dev -H localhost -p 3100
