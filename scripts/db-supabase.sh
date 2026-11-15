#!/usr/bin/env bash
# Safe migration preview/apply with explicit remote project ref.
# Usage: ./scripts/db-supabase.sh staging|production preview|apply
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
# shellcheck source=supabase-targets.sh
source "$SCRIPT_DIR/supabase-targets.sh"

if [[ $# -ne 2 ]] || [[ "$2" != "preview" && "$2" != "apply" ]]; then
  echo "Usage: $0 staging|production preview|apply" >&2
  exit 2
fi

tsg_select_target "$1" "$REPO_ROOT"
ACTION="$2"
MIGRATIONS_DIR="$REPO_ROOT/supabase/migrations"

for required in \
  20261109000000_clean_schema.sql \
  20261109000001_reference_seed.sql; do
  if [[ ! -f "$MIGRATIONS_DIR/$required" ]]; then
    echo "STOP: Missing clean baseline migration: $required" >&2
    exit 2
  fi
done

# Never accidentally push the old incremental chain after the baseline.
shopt -s nullglob
migration_files=("$MIGRATIONS_DIR"/*.sql)
shopt -u nullglob
for migration_path in "${migration_files[@]}"; do
  filename="${migration_path##*/}"
  if [[ ! "$filename" =~ ^[0-9]{14}_[a-zA-Z0-9_]+\.sql$ ]] ||
     [[ "$filename" < "20261109000000" ]]; then
    echo "STOP: Unexpected or legacy migration in active folder: $filename" >&2
    echo "Keep historical migrations outside supabase/migrations/." >&2
    exit 2
  fi
done

tsg_print_target
printf 'Migration files in active folder: %s\n' "${#migration_files[@]}"
echo "Action: $ACTION"
echo

cd "$REPO_ROOT"
echo "Migration dry run against $TSG_TARGET_ENV ($TSG_TARGET_REF):"
npx supabase db push --remote="$TSG_TARGET_REF" --dry-run

if [[ "$ACTION" == "preview" ]]; then
  echo
  echo "Preview complete. NO migrations were applied."
  exit 0
fi

echo
echo "Review the migration list above before continuing."
echo "WARNING: This may alter the hosted database; make sure you have a backup."
tsg_confirm_apply

npx supabase db push --remote="$TSG_TARGET_REF"
echo "Migration push completed for $TSG_TARGET_ENV ($TSG_TARGET_REF)."
