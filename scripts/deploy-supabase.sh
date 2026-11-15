#!/usr/bin/env bash
# Deploy only the four known Edge Functions to an explicitly selected project.
# Usage: ./scripts/deploy-supabase.sh staging|production
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
# shellcheck source=supabase-targets.sh
source "$SCRIPT_DIR/supabase-targets.sh"

if [[ $# -ne 1 ]]; then
  echo "Usage: $0 staging|production" >&2
  exit 2
fi

tsg_select_target "$1" "$REPO_ROOT"

FUNCTIONS=(
  admin-manage-clients
  send-assessment-report
  download-assessment-report
  dispatch-assessment-notifications
)

for function_name in "${FUNCTIONS[@]}"; do
  if [[ ! -f "$REPO_ROOT/supabase/functions/$function_name/index.ts" ]]; then
    echo "STOP: Missing Edge Function: supabase/functions/$function_name/index.ts" >&2
    exit 2
  fi
done

if [[ ! -d "$REPO_ROOT/supabase/functions/_shared" ]]; then
  echo "STOP: Shared Edge Function helpers are missing." >&2
  exit 2
fi

tsg_print_target
echo "Will deploy ONLY these four functions:"
printf '  - %s\n' "${FUNCTIONS[@]}"
echo "JWT verification is disabled at the gateway because these handlers implement their own authentication checks."
echo "No functions will be deleted (--prune is intentionally not used)."
echo

tsg_confirm_apply

cd "$REPO_ROOT"
for function_name in "${FUNCTIONS[@]}"; do
  echo "Deploying $function_name to $TSG_TARGET_ENV ($TSG_TARGET_REF)..."
  npx supabase functions deploy "$function_name" \
    --remote="$TSG_TARGET_REF" \
    --no-verify-jwt
done

echo "Deployment completed for $TSG_TARGET_ENV ($TSG_TARGET_REF)."
