#!/usr/bin/env bash
# Accept only an exact 40-character commit SHA that is on a branch of origin. This proves where
# the code came from, not that anyone approved it: approval is the environment's job.
set -euo pipefail
sha="${1:-}"
[[ "$sha" =~ ^[0-9a-f]{40}$ ]] || { echo "::error::candidate_sha must be a full 40-character commit SHA"; exit 1; }
git cat-file -e "${sha}^{commit}" 2>/dev/null || { echo "::error::candidate_sha is not a commit in this repository"; exit 1; }
[ -n "$(git for-each-ref --contains "$sha" --format='%(refname)' refs/remotes/origin)" ] ||
  { echo "::error::candidate_sha is not on any branch of this repository"; exit 1; }
echo "candidate $sha accepted"
