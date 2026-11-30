#!/bin/sh
# Read-only catalog check. Prompts in Terminal; no credentials stored.
set -eu
umask 077
base=/Users/Sean/.codex/worktrees/classendo-production-candidate/learning-platform/docs
ca="$base/supabase-production-ca-2021.pem"
expected=807025AD50D4ED219D2C9C7D299C004F824EB00CF7F65AFEF607D07B72E6CAFA
actual=$(/opt/homebrew/opt/openssl@4/bin/openssl x509 -in "$ca" -noout -fingerprint -sha256 | sed 's/^.*=//; s/://g')
[ "$actual" = "$expected" ] || { printf '%s\n' 'Certificate fingerprint mismatch; stopping.' >&2; exit 1; }
expected_guard=bd9db9dc78e03c61a5e55f214711640c860d83e6fc7b630e61a633c6906177fa
actual_guard=$(/usr/bin/shasum -a 256 "$base/phase12-production-release/guard.sql" | /usr/bin/awk '{print $1}')
[ "$actual_guard" = "$expected_guard" ] || { printf '%s\n' 'Preflight SQL hash mismatch; stopping.' >&2; exit 1; }
printf '%s\n' 'READ ONLY. Target: production project tsccyjrniiamnwgrtvpw. Enter its existing database password at the hidden prompt.'
env -i PATH=/usr/bin:/bin PGOPTIONS='-c default_transaction_read_only=on' PGSSLMODE=verify-full PGSSLROOTCERT="$ca" PGGSSENCMODE=disable PGCONNECT_TIMEOUT=15 \
 /opt/homebrew/opt/libpq@17/bin/psql --no-psqlrc --quiet --single-transaction --set=ON_ERROR_STOP=1 \
 --host=aws-1-ap-northeast-2.pooler.supabase.com --port=5432 --username=postgres.tsccyjrniiamnwgrtvpw --dbname=postgres --password \
 --file="$base/phase12-production-release/guard.sql"
printf '%s\n' 'Production read-only preflight passed.'
