---
name: evidence-and-handoff
description: "Use to record release or audit evidence and hand work to another session or person, with exact statuses."
---

# evidence-and-handoff

Safety contract: [docs/AGENT_TOOLING.md](../../../docs/AGENT_TOOLING.md). This is a procedure; it does not run or authorise anything.

Keep **one** record per candidate, outside the public repo (`~/ooh-release-records/<date-lane>/release.json`), from [release-record.example.json](release-record.example.json). It references `release-manifest.json` and `release:evidence` output rather than copying them.

Statuses, each needing its own evidence: `local`, `pushed`, `reviewed`, `ci-green`, `backup-qualified`, `merged`, `deployed`, `live-verified`, `blocked`. A later status does not imply an earlier one.

Record: SHA and tree; target configuration; artifact hashes; every test failure and retry, explained or marked unexplained; coverage gaps; who restores BACKUP. Sensitive evidence stays private; put no secrets or personal data in it.

Check it: `node scripts/agent-tooling/checks.mjs record <file>`. Do not keep evidence only in `/tmp`: a reboot erases it.
