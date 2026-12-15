#!/usr/bin/env bash
# One-time GitHub setup for this repository. Needs the GitHub CLI signed in as a repository admin.
# Safe to run again: it updates settings and the ruleset in place.
#
#   bash scripts/setup-github.sh
#
# Environment variables:
#   REQUIRED_APPROVALS  approving reviews needed to merge (default 0, since GitHub does not let
#                       you approve your own PR; set 1 or more once you have reviewers)
#   ADMIN_BYPASS        1 (default) lets admins merge a PR whose checks did not run, such as the
#                       release PR; 0 removes that. Admins still cannot push to main directly.
set -euo pipefail

approvals="${REQUIRED_APPROVALS:-0}"
admin_bypass="${ADMIN_BYPASS:-1}"
repo=$(gh repo view --json nameWithOwner --jq .nameWithOwner)
echo "Configuring $repo"

# Merge settings: squash only, PR title and description become the commit on main.
gh api --method PATCH "repos/$repo" --silent \
  -F allow_squash_merge=true \
  -F allow_merge_commit=false \
  -F allow_rebase_merge=false \
  -F allow_update_branch=true \
  -F delete_branch_on_merge=true \
  -f squash_merge_commit_title=PR_TITLE \
  -f squash_merge_commit_message=PR_BODY
echo "Merge settings: squash only, branch deleted after merge"

# Let workflows open pull requests (release-please needs this).
gh api --method PUT "repos/$repo/actions/permissions/workflow" --silent \
  -f default_workflow_permissions=read \
  -F can_approve_pull_request_reviews=true
echo "Actions: workflows may open pull requests"

# Labels used by the issue templates and the roadmap skill (issue types need an organization).
gh label create bug --color d73a4a --description "Something in main does not work" --force >/dev/null
gh label create feature --color a2eeef --description "User outcome; parent of tasks" --force >/dev/null
gh label create task --color c5def5 --description "One pull request of work" --force >/dev/null
gh label create spike --color fbca04 --description "Timeboxed question for the design" --force >/dev/null
gh label create question --color d876e3 --description "Needs an answer from a maintainer" --force >/dev/null
echo "Labels: bug, feature, task, spike, question"

# Required checks: the job names in .github/required-checks.txt.
checks=$(grep -v '^[[:space:]]*#' .github/required-checks.txt | sed '/^[[:space:]]*$/d' |
  sed 's/.*/{ "context": "&" }/' | paste -sd, -)

# Ruleset for the default branch.
bypass='[]'
if [ "$admin_bypass" = "1" ]; then
  bypass='[{"actor_id": 5, "actor_type": "RepositoryRole", "bypass_mode": "pull_request"}]'
fi
ruleset=$(cat <<EOF
{
  "name": "Protect main",
  "target": "branch",
  "enforcement": "active",
  "bypass_actors": $bypass,
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    { "type": "required_linear_history" },
    {
      "type": "pull_request",
      "parameters": {
        "required_approving_review_count": $approvals,
        "dismiss_stale_reviews_on_push": true,
        "require_code_owner_review": false,
        "require_last_push_approval": false,
        "required_review_thread_resolution": true,
        "allowed_merge_methods": ["squash"]
      }
    },
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": true,
        "do_not_enforce_on_create": true,
        "required_status_checks": [$checks]
      }
    }
  ]
}
EOF
)

existing=$(gh api "repos/$repo/rulesets" --jq '.[] | select(.name == "Protect main") | .id' 2>/dev/null || true)
if [ -n "$existing" ]; then
  method=PUT
  path="repos/$repo/rulesets/$existing"
else
  method=POST
  path="repos/$repo/rulesets"
fi
if printf '%s' "$ruleset" | gh api --method "$method" "$path" --input - --silent; then
  echo "Ruleset 'Protect main': PR required, these checks must pass on an up-to-date branch: $checks"
else
  echo "Could not create the ruleset. Private repositories need GitHub Pro, Team or Enterprise for" >&2
  echo "rulesets. Make the repository public, upgrade, or protect main by hand in Settings > Rules." >&2
  exit 1
fi
