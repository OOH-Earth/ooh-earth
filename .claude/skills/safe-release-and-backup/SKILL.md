---
name: safe-release-and-backup
description: "Use when releasing or qualifying an OOH Earth candidate: reserving BACKUP, snapshotting, deploying, restoring and verifying what is served."
---

# safe-release-and-backup

Safety contract: [docs/AGENT_TOOLING.md](../../../docs/AGENT_TOOLING.md). This is a procedure; it does not run or authorise anything.

1. **Discover now**: serving manifest and asset names, branch heads, open PRs, who holds BACKUP. Memory and chat are leads, not facts.
2. **Reserve** BACKUP and get the peer acknowledgement. No acknowledgement, no window.
3. **Snapshot** the served bytes and hashes, and write the exact restore command, before writing.
4. **Candidate**: one SHA, reviewed by someone else, CI green on that SHA. A new commit voids both.
5. **Preflight**: `/base44-environment-preflight`. Split consequences: frontend / functions / config / schema / data, each with its own rollback.
6. **Qualify**, finish artifact verification, **then** restore. Restoring while verification still reads the deployment invalidates it.
7. **Verify restoration** by hashes. Name who is responsible if the session ends first.
8. **Production**: human merge and authorisation. Then check what is served, not the command output.
9. Never roll back automatically to a build with a known vulnerability; put the choice to the owner.
State changes go through `npm run release:transition`; see `docs/TESTING_AND_RELEASE.md`.
