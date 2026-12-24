---
name: github-operations
description: "Use before any GitHub write on this repo: branch, push, PR, review record, merge handoff or status report."
---

# github-operations

Safety contract: [docs/AGENT_TOOLING.md](../../../docs/AGENT_TOOLING.md). Review rules: [docs/REVIEW_CONTRACT.md](../../../docs/REVIEW_CONTRACT.md). This procedure authorises nothing.

1. **Before**: confirm repository, target branch and current head (`gh pr view <n> --json headRefOid,baseRefName,state`). Search open and closed PRs before creating one.
2. **Ancestry**: `git log --oneline <base>..<head>`. Every commit must belong to this change; held or unrelated work means stop.
3. **Branches**: new work on a new branch. No force push, reset of a shared branch, branch deletion, mass issue edits or settings changes without that exact scope.
4. **Merge** only when authorised for this PR, with `--match-head-commit <full sha>`. Respect required reviews. The release line is unprotected, so GitHub will not stop you: that is not permission.
5. **After every write**, read the remote state back.
6. **Merged is not deployed.** Report them separately; see `/evidence-and-handoff`.
7. **Denied?** If a permission check or a reviewer refuses, stop that action, say what was refused and why, and hand the exact command to the owner. Do not try another tool or route.
