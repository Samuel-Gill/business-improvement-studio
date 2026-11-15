#!/usr/bin/env bash
# Public project references only. Do not add API keys, passwords or access tokens.
# This file is sourced by the two deployment scripts; do not run it directly.

TSG_STAGING_PROJECT_REF="jymknfqjaipjjyzvgztn"
TSG_PRODUCTION_PROJECT_REF="ewwbjfuqptwzqqakbimk"

# Arguments: environment, repository root
# Exports TSG_TARGET_ENV, TSG_TARGET_REF, TSG_TARGET_BRANCH.
tsg_select_target() {
  if [[ $# -ne 2 ]]; then
    echo "Internal error: missing deployment target or repository path." >&2
    return 2
  fi

  TSG_TARGET_ENV="$1"
  local repo_root="$2"

  case "$TSG_TARGET_ENV" in
    staging)
      TSG_TARGET_REF="$TSG_STAGING_PROJECT_REF"
      TSG_TARGET_BRANCH="staging"
      ;;
    production)
      TSG_TARGET_REF="$TSG_PRODUCTION_PROJECT_REF"
      TSG_TARGET_BRANCH="main"
      ;;
    *)
      echo "Choose 'staging' or 'production'." >&2
      return 2
      ;;
  esac

  # Supabase hosted project refs are 20 lowercase letters.
  if [[ ! "$TSG_TARGET_REF" =~ ^[a-z]{20}$ ]]; then
    echo "Invalid Supabase project reference for $TSG_TARGET_ENV." >&2
    return 2
  fi

  local branch
  branch="$(git -C "$repo_root" symbolic-ref --quiet --short HEAD 2>/dev/null || true)"
  if [[ "$branch" != "$TSG_TARGET_BRANCH" ]]; then
    echo "STOP: Git branch is '${branch:-detached or unavailable}', but $TSG_TARGET_ENV requires '$TSG_TARGET_BRANCH'." >&2
    return 2
  fi

  # Production must deploy a reviewed commit, not local uncommitted changes.
  if [[ "$TSG_TARGET_ENV" == "production" ]] &&
     [[ -n "$(git -C "$repo_root" status --porcelain --untracked-files=normal)" ]]; then
    echo "STOP: Production requires a clean Git working tree. Review/commit changes first." >&2
    return 2
  fi

  export TSG_TARGET_ENV TSG_TARGET_REF TSG_TARGET_BRANCH
}

tsg_print_target() {
  echo
  echo "=============================================="
  echo "  TARGET      : $TSG_TARGET_ENV"
  echo "  SUPABASE REF: $TSG_TARGET_REF"
  echo "  GIT BRANCH  : $TSG_TARGET_BRANCH"
  echo "=============================================="
  echo
}

tsg_confirm_apply() {
  # Prevent non-interactive production deployments through these local scripts.
  if [[ ! -t 0 ]]; then
    echo "STOP: Deployment requires an interactive terminal for confirmation." >&2
    return 2
  fi
  local typed
  read -r -p "Type '$TSG_TARGET_REF' to confirm changes to $TSG_TARGET_ENV: " typed
  if [[ "$typed" != "$TSG_TARGET_REF" ]]; then
    echo "Cancelled: project reference did not match." >&2
    return 2
  fi
}
