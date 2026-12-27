# Agent operating guide

Read this before changing the repository. It grants no authority; approvals and branch rules stand.

- **Verify before acting.** Read the served manifest, branch heads and open PRs now. Notes and chat are leads.
- **One owner and worktree per concern.** Do not edit, stop or reset another session's work.
- **One production release owner** at a time; only that owner deploys.
- **Production is built from `maintenance/ui-release-base-infra`**, not `main`, with `npm run build:release`.
  Branch a release fix from that line, even where older guides say `main`.
- **Never** put secrets in output, or create real records or charges to test something.
- **Gates belong to one commit:** CI, independent review and BACKUP qualification. A new commit voids them.
- **A refused action stays refused.** Say what was blocked; do not try another route.
- **Keep the words apart:** merged, deployed, verified live. Report the first failure even if a rerun passes.

When needed, not before:
- Editing `.github/`: [workflow-security](../../.claude/skills/workflow-security/SKILL.md).
- Releasing or using BACKUP: [safe-release-and-backup](../../.claude/skills/safe-release-and-backup/SKILL.md) and [Testing and release](../TESTING_AND_RELEASE.md).
- Roles, review contract and tooling: [AGENT_TOOLING](../AGENT_TOOLING.md).

Claude Code finds `.claude/skills/*/SKILL.md` by their descriptions. Other tools may not: open the file.
