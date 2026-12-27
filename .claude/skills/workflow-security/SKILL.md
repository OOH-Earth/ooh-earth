---
name: workflow-security
description: "Use when editing anything under .github/ or a script a workflow runs: permissions, secrets, triggers, action pins, check reporting."
---

# workflow-security

A procedure; it grants no authority.

**Needed:** the base branch, the workflows touched, and whether any job sees a secret.

1. Token read-only at top level; add a write scope only to the job that needs it, and never to a job that runs candidate code.
2. Checkouts use `persist-credentials: false` unless the job pushes.
3. Inputs, outputs and secrets reach shell through `env`, quoted. No `pull_request_target` with untrusted code; no new tokens or PATs.
4. Actions pinned to a full commit SHA with the version in a comment.
5. A gate that cannot read its input fails. Add a negative fixture for each security property.
6. Run `npm run test:ci-workflow-guard` and the tests for any script changed. Keep required check names, or write down the migration.
7. Before credentialed code: exact commit, approval for that commit, target confirmed as BACKUP, cleanup limited to the run's own records.

**Stop** if a change needs a repository setting, a secret, or a run against live services: hand it to the owner.

**Report:** head SHA, what is now refused that was accepted before, what could not be exercised.
