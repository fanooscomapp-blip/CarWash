#!/usr/bin/env bash
# Grant (or revoke) the SaaS platform console to an admin user by email.
#   bash /opt/carwash/deploy/make-platform-admin.sh you@company.com [off]
set -euo pipefail
cd "$(dirname "$0")/.."
EMAIL="${1:?usage: make-platform-admin.sh <email> [off]}"; FLAG=true; [ "${2:-}" = "off" ] && FLAG=false
C="docker compose -f docker-compose.yml -f docker-compose.prod.yml"
DBU="${POSTGRES_USER:-carwash}"; DBN="${POSTGRES_DB:-carwash}"
$C exec -T db psql -v ON_ERROR_STOP=1 -U "$DBU" "$DBN" -c "UPDATE users SET is_platform_admin = $FLAG WHERE lower(email) = lower('$EMAIL') AND user_type = 'admin' RETURNING email, is_platform_admin;"
echo "Done. Log out and in again to see the Platform menu."
