#!/bin/bash
set -eu
dir=$(mktemp -d /private/tmp/cher-check.XXXXXX)
initdb -D "$dir/data" -A trust --no-locale -E UTF8 >/dev/null
pg_ctl -D "$dir/data" -o "-k $dir -h '' -p 54379" -l "$dir/server.log" start
server=''
finish(){
 if [ -n "$server" ]; then kill "$server" || true; fi
 pg_ctl -D "$dir/data" stop
}
trap finish EXIT
export APP_URL=http://127.0.0.1:3018
export DATABASE_URL="postgresql://$(whoami)@localhost:54379/postgres?host=$dir"
node invite.mjs > "$dir/invite"
node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3018 > "$dir/web.log" 2>&1 &
server=$!
sleep 2
node tests/access.mjs
