#!/bin/sh
# Production transaction. Run only after release checks and read-only preflight pass.
set -eu
umask 077
base=/Users/Sean/.codex/worktrees/classendo-production-candidate/learning-platform/docs
ca="$base/supabase-production-ca-2021.pem"
check_hash() { actual=$(/usr/bin/shasum -a 256 "$2" | /usr/bin/awk '{print $1}'); [ "$actual" = "$1" ] || { printf '%s\n' 'Reviewed file integrity check failed; stopping.' >&2; exit 1; }; }
expected_ca=807025AD50D4ED219D2C9C7D299C004F824EB00CF7F65AFEF607D07B72E6CAFA
actual_ca=$(/opt/homebrew/opt/openssl@4/bin/openssl x509 -in "$ca" -noout -fingerprint -sha256 | sed 's/^.*=//; s/://g')
[ "$actual_ca" = "$expected_ca" ] || { printf '%s\n' 'Certificate fingerprint mismatch; stopping.' >&2; exit 1; }
check_hash 413bdbc86f2990c6a2e4dc61ce8c2082d352911ecb60c3471011fe74e81fb3fd "$base/phase1-atomic-save-proposal.sql"
check_hash bd9db9dc78e03c61a5e55f214711640c860d83e6fc7b630e61a633c6906177fa "$base/phase12-production-release/guard.sql"
check_hash 9811d4e26be94ea31d3cfb2af0364fc4a9475532e4e62eb4ed80cee549626325 "$base/phase12-production-release/postcheck.sql"
printf '%s\n' 'PRODUCTION migration target: tsccyjrniiamnwgrtvpw. Enter its existing database password at the hidden prompt.'
env -i PATH=/usr/bin:/bin PGSSLMODE=verify-full PGSSLROOTCERT="$ca" PGGSSENCMODE=disable PGCONNECT_TIMEOUT=15 \
 /opt/homebrew/opt/libpq@17/bin/psql --no-psqlrc --quiet --single-transaction --set=ON_ERROR_STOP=1 \
 --host=aws-1-ap-northeast-2.pooler.supabase.com --port=5432 --username=postgres.tsccyjrniiamnwgrtvpw --dbname=postgres --password \
 --file="$base/phase12-production-release/guard.sql" --file="$base/phase1-atomic-save-proposal.sql" --file="$base/phase12-production-release/postcheck.sql"
printf '%s\n' 'The production atomic-save function transaction committed successfully.'
