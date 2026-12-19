#!/bin/sh
set -eu
cp -R public .next/standalone/
cp -R .next/static .next/standalone/.next/
HOSTNAME="${DESKFLOW_BIND:-localhost}" exec node .next/standalone/server.js
