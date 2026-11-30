#!/bin/sh
set -eu
umask 077
sql="/Users/Sean/.codex/worktrees/classendo-production-candidate/learning-platform/docs/phase3-production-release/phase3-transaction.sql"
ca="/Users/Sean/.codex/worktrees/classendo-production-candidate/learning-platform/docs/supabase-production-ca-2021.pem"
[ "$(/usr/bin/shasum -a 256 "$sql" | /usr/bin/awk '{print $1}')" = "a2c154c928122e8b132f8203bf756ec618c27965cab7d8214713cfa857cbbe46" ] || { echo 'Migration integrity mismatch; stopped.' >&2; exit 1; }
[ "$(/opt/homebrew/opt/openssl@4/bin/openssl x509 -in "$ca" -noout -fingerprint -sha256 | /usr/bin/sed 's/^.*=//; s/://g')" = '807025AD50D4ED219D2C9C7D299C004F824EB00CF7F65AFEF607D07B72E6CAFA' ] || { echo 'Certificate mismatch; stopped.' >&2; exit 1; }
echo 'Target: production project tsccyjrniiamnwgrtvpw. Enter its existing database password at the hidden prompt.'
env -i PATH=/usr/bin:/bin PGSSLMODE=verify-full PGSSLROOTCERT="$ca" PGGSSENCMODE=disable PGCONNECT_TIMEOUT=15 /opt/homebrew/opt/libpq@17/bin/psql --no-psqlrc --quiet --set=ON_ERROR_STOP=1 --host=aws-1-ap-northeast-2.pooler.supabase.com --port=5432 --username=postgres.tsccyjrniiamnwgrtvpw --dbname=postgres --password --file="$sql"
echo 'Phase 3 production transaction committed.'
